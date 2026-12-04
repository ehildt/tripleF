import { Inject, Injectable } from '@nestjs/common';
import {
  buildMemoryProfilePrompt,
  MEMORY_PROFILE_INSTRUCTIONS,
} from '@triplef/agent/prompts';
import {
  isAllFieldsNullWipe,
  type MemoryCognitionProfile,
  mergeCognitionProfiles,
} from '@triplef/agent/schemas';
import { AiSdkService } from '@triplef/ai-sdk';
import { CoreLoggerService } from '@triplef/core-logger';

import { MemorySearchService } from '../../memory-partition/services/memory-search.service.js';
import { mapPointToPriorFact } from '../../memory-partition/services/vectorize/jobs/helpers/map-point-to-prior-fact.helper.js';
import { OllamaConfigService } from '../../ollama/configs/ollama-config.service.js';
import { buildProviderOptions } from '../../ollama/helpers/provider-options.helper.js';
import { VECTOR_DATABASE_CONFIG } from '../../vector-database/constants/vector-database.constants.js';
import { derivePayloadChars } from '../../vector-database/helpers/derive-payload-chars.helper.js';
import type { MemoryProfileJobData } from '../../vector-database/models/memory.model.js';
import type { VectorDatabaseConfig } from '../../vector-database/models/vector-database-config.model.js';
import { MemoryEnqueueService } from '../../vector-database/services/memory-enqueue.service.js';
import { MemoryOverridesService } from '../../vector-database/services/memory-overrides.service.js';
import { mapPointToInsight } from '../helpers/map-point-to-insight.helper.js';
import { parseMemoryProfileVerdict } from '../helpers/parse-memory-profile-verdict.helper.js';

import { MemoryCognitionService } from './memory-cognition.service.js';
import type { CognitionScope } from './memory-cognition.service.types.js';

/** Outcome of resolving and persisting a merged cognition profile. */
interface StoreMergedProfileResult {
  /** Whether the merged profile was persisted. */
  stored: boolean;
  /** Profile paths removed by the merge, including rejected store outcomes. */
  removals: string[];
}

/**
 * Cognition-profile job handler (vectorize queue): maintains the AI's own
 * memory of THIS user — one structured profile document plus derived insight
 * records. Deliberately a dedicated LLM call fed the turn's two sides, the
 * current profile, the space's derived insights, and this user's probed
 * prior facts (cross-conversation connective tissue); runs in the background
 * queue, so a cognition hiccup costs a BullMQ retry, never a turn.
 *
 * The verdict's profile is a PATCH merged over the stored document in code
 * (mergeCognitionProfiles): omitted fields survive, null fields are removed,
 * everything else replaces — only changed fields travel, and nothing stored
 * is dropped unless the patch says so.
 *
 * Not classifier-gated: derived understanding accrues from ordinary turns
 * ("subconscious formation" — the user never asks for it). profile: null +
 * empty insights is a correct, complete no-op outcome.
 */
@Injectable()
export class MemoryProfileJobService {
  /** Bounded insight read for the job's context — the prompt builder truncates further. */
  private static readonly PROFILE_INSIGHT_CONTEXT_LIMIT = 30;

  /** Bounded prior-facts probe for the job's context — connective cues for cross-conversation insights. */
  private static readonly FACT_PROBE_LIMIT = 5;

  constructor(
    private readonly logger: CoreLoggerService,
    private readonly aiSdkService: AiSdkService,
    private readonly ollamaConfigService: OllamaConfigService,
    private readonly memoryCognition: MemoryCognitionService,
    private readonly memoryOverrides: MemoryOverridesService,
    private readonly memorySearch: MemorySearchService,
    private readonly memoryEnqueue: MemoryEnqueueService,
    @Inject(VECTOR_DATABASE_CONFIG)
    private readonly vectorDatabaseConfig: VectorDatabaseConfig,
  ) {}

  async execute(data: MemoryProfileJobData): Promise<void> {
    const scope: CognitionScope = {
      memoryCognition: data.memoryCognition,
      sessionId: data.sessionId,
      conversationId: data.conversationId,
      requestId: data.requestId,
    };
    const limit = this.memoryOverrides.getCognitionLimit();
    const maxPayloadChars = derivePayloadChars(
      data.numCtx,
      this.vectorDatabaseConfig.profilePayloadRatio,
      this.vectorDatabaseConfig.profilePayloadChars,
    );
    const current = await this.memoryCognition.getProfile(data.memoryCognition);
    // The job's third input: the space's derived insights. The profile is a
    // routing map and the insights are its depth — the model sees both so it
    // can promote durable topics it already knows into the profile instead of
    // re-deriving them from a single turn (a sparse profile stays sparse
    // otherwise: the job only ever saw CURRENT PROFILE + one turn).
    const insights = await this.memoryCognition.listInsights(
      data.memoryCognition,
      MemoryProfileJobService.PROFILE_INSIGHT_CONTEXT_LIMIT,
    );
    // The space's stored convictions — the synthesis lane's conclusions the
    // profile job may promote into the profile's convictions facet.
    const convictions = await this.memoryCognition.listConvictions(
      data.memoryCognition,
      MemoryProfileJobService.PROFILE_INSIGHT_CONTEXT_LIMIT,
    );
    // The job's fourth input: the user's OWN fact statements probed by this
    // turn's topic — the connective tissue for cross-conversation insights.
    // A failed probe degrades to no prior facts (searchByText never throws).
    const priorFacts = data.memoryPartition
      ? await this.memorySearch.searchByText({
          memoryPartition: data.memoryPartition,
          text: data.userRequest,
          limit: MemoryProfileJobService.FACT_PROBE_LIMIT,
          // Insight-formation probe — not user engagement.
          trackHeat: false,
        })
      : [];

    const { text } = await this.aiSdkService.generateChat({
      model: data.model,
      messages: [
        { role: 'system', content: MEMORY_PROFILE_INSTRUCTIONS },
        {
          role: 'user',
          content: buildMemoryProfilePrompt({
            userRequest: data.userRequest,
            assistantResponse: data.assistantResponse,
            currentProfile:
              current && Object.keys(current).length > 0
                ? JSON.stringify(current)
                : undefined,
            insights: insights.map(mapPointToInsight),
            convictions: convictions.map((conviction) => ({
              text: conviction.text,
            })),
            priorFacts: priorFacts.map(mapPointToPriorFact),
            limit,
            maxPayloadChars,
          }),
        },
      ],
      providerOptions: buildProviderOptions({
        think: false,
        keepAlive: this.ollamaConfigService.config.keepAlive,
        numCtx: data.numCtx,
      }),
      tools: {},
    });

    const verdict = parseMemoryProfileVerdict(text);
    if (!verdict) {
      // A garbage verdict of a fixed payload is not a transient fault —
      // retrying the identical call burns model tokens on the same outcome
      // (small models echo prose, chatty refusals arrive on NSFW turns).
      // Log with a raw preview for diagnosability, then skip the turn:
      // cognition learning is best-effort by design. Genuine infrastructure
      // failures (embed/store/Postgres/Qdrant) still throw → retry → DLQ.
      this.logger.warn(MemoryProfileJobService.name, {
        msg: 'Memory-profile verdict unparseable — turn skipped',
        requestId: data.requestId,
        rawPreview: (text ?? '').slice(0, 200),
      });
      return;
    }

    let storedProfile = false;
    let removals: string[] = [];
    if (verdict.profile) {
      const outcome = await this.storeMergedProfile(
        scope,
        verdict.profile,
        limit,
        data.requestId,
      );
      storedProfile = outcome.stored;
      removals = outcome.removals;
    }
    const storedInsights = verdict.insights.length
      ? await this.memoryCognition.upsertInsights(scope, verdict.insights)
      : 0;
    const storedEpisode = verdict.episode
      ? await this.memoryCognition.upsertEpisode(scope, verdict.episode)
      : 0;

    if (!storedProfile && storedInsights === 0 && storedEpisode === 0) {
      this.logger.debug(MemoryProfileJobService.name, {
        msg: 'Memory-profile job learned nothing durable',
        requestId: data.requestId,
      });
      return;
    }
    this.logger.info(MemoryProfileJobService.name, {
      msg: 'Memory-profile job stored',
      requestId: data.requestId,
      profileStored: storedProfile,
      removals,
      insights: storedInsights,
      episodes: storedEpisode,
    });

    await this.autoTriggerReflect(data.memoryCognition, data.model);
  }

  /**
   * Auto-trigger the reflection sweep over the cognition space after a real
   * profile job — newly stored insights are unreflected, so the friction
   * screen picks them up. Gated by cognitionReflectAutoEnabled; the model
   * falls back to the profile job's (turn) model when no dedicated reflection
   * model is configured.
   */
  private async autoTriggerReflect(
    memoryCognition: string,
    fallbackModel: string,
  ): Promise<void> {
    if (!this.memoryOverrides.getCognitionReflectAutoEnabled()) return;
    await this.memoryEnqueue.enqueueReflectJob({
      lane: 'cognition',
      scopeKey: memoryCognition,
      model: this.memoryOverrides.getReflectModel() ?? fallbackModel,
      limit: this.memoryOverrides.getReflectBatchLimit(),
      maxCandidates: this.memoryOverrides.getReflectMaxCandidates(),
    });
  }

  /**
   * Resolve a profile verdict patch over the freshest stored document and
   * store the result. Two guards keep a bad verdict from damaging the
   * document: an all-null wipe is rejected (explicit forget requests empty
   * the document through the memory-cognition-forget tool first, so a full wipe
   * reaching the merge means the model mis-read "omit unchanged fields" as
   * "reset the document") and an over-cap merge keeps the old document (the
   * limit is the valve — never truncate JSON mid-structure, never retry a
   * condition a retry cannot fix).
   */
  private async storeMergedProfile(
    scope: CognitionScope,
    patch: MemoryCognitionProfile,
    limit: number,
    requestId?: string,
  ): Promise<StoreMergedProfileResult> {
    // Re-read AFTER the model call so the merge base is as fresh as possible
    // (the vectorize worker's default concurrency is 2 — profile jobs can
    // overlap); with the profile in Postgres the read-merge-write tail is a
    // single atomic row upsert.
    const fresh = await this.memoryCognition.getProfile(scope.memoryCognition);
    if (isAllFieldsNullWipe(fresh, patch)) {
      this.logger.warn(MemoryProfileJobService.name, {
        msg: 'Memory-profile patch nulls every stored field — suspicious full wipe, keeping the stored document',
        requestId,
      });
      return { stored: false, removals: [] };
    }
    const merged = mergeCognitionProfiles(fresh, patch);
    if (merged.profile === undefined) {
      return { stored: false, removals: merged.removals };
    }
    const serialized = JSON.stringify(merged.profile);
    if (serialized.length > limit) {
      this.logger.warn(MemoryProfileJobService.name, {
        msg: 'Merged memory profile exceeds the character cap — keeping the old document',
        requestId,
        limit,
      });
      return { stored: false, removals: merged.removals };
    }
    await this.memoryCognition.storeProfile(scope, merged.profile, limit);
    return { stored: true, removals: merged.removals };
  }
}
