import { Injectable } from '@nestjs/common';
import {
  buildClarificationTranslationSystemPrompt,
  buildClarificationTranslationUserPrompt,
  buildCognitionProfileSection,
  buildMemoryProbeSection,
  buildSynopsisProbeSection,
} from '@triplef/agent/prompts';
import type { IntentResult } from '@triplef/agent/schemas';
import { isImageTaskTemplate } from '@triplef/agent/schemas';
import { AiSdkService } from '@triplef/ai-sdk';
import { CoreLoggerService } from '@triplef/core-logger';
import { SocketIOService } from '@triplef/socketio';

import {
  EPISODE_PROBE_LIMIT,
  EPISODE_TAG,
} from '../../../../memory-client/constants/memory-client.constants.js';
import { MemoryCognitionService } from '../../../../memory-client/services/memory-cognition.service.js';
import { MemoryOverridesService } from '../../../../memory-client/services/memory-overrides.service.js';
import { MemoryPartitionRecordsService } from '../../../../memory-client/services/memory-partition-records.service.js';
import { MemorySynopsesService } from '../../../../memory-client/services/memory-synopses.service.js';
import { buildProviderOptions } from '../../../../ollama/helpers/provider-options.helper.js';
import { InterpretActionService } from '../../../actions/interpret.action.js';
import type { InterpretResult } from '../../../actions/interpret.action.types.js';
import { HARNESS_EVENT_TYPES } from '../../../constants/harness-event-types.constant.js';
import { emitHarnessEvent } from '../../../emitters/emit-harness-event.emitter.js';
import {
  HARNESS_ACTIVITY_KEYS,
  resolveHarnessActivityLanguage,
} from '../../../helpers/activity/harness-activity.helper.js';
import { splitCognitionProfile } from '../../../helpers/cognition/split-cognition-profile.helper.js';
import type { CompiledDomainPlan } from '../../../helpers/planning/compile-domain-plan.helper.types.js';
import type { HarnessContext } from '../../context/harness-context.types.js';
import { StepHandler } from '../harness-step.interface.js';

/**
 * Fallback for a classifier that emitted an image-only template although
 * nothing is attached. Mirrors the prompt's IMAGE-REQUIRED TEMPLATE
 * GUARDRAIL: never ask the user for an image here — informational
 * comparisons become 'evaluation', describe/ocr follow-ups without
 * attachments become 'summary'.
 */
const IMAGE_REQUIRED_TEMPLATE_FALLBACKS: Record<
  string,
  'evaluation' | 'summary'
> = {
  compare: 'evaluation',
  describe: 'summary',
  ocr: 'summary',
};

@Injectable()
export class InterpretStepService implements StepHandler {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly interpretAction: InterpretActionService,
    private readonly io: SocketIOService,
    private readonly aiSdkService: AiSdkService,
    private readonly memoryRecords: MemoryPartitionRecordsService,
    private readonly memorySynopses: MemorySynopsesService,
    private readonly memoryCognition: MemoryCognitionService,
    private readonly memoryOverrides: MemoryOverridesService,
  ) {}

  async execute(ctx: HarnessContext): Promise<void> {
    await this.emitStatus(ctx, HARNESS_ACTIVITY_KEYS.understanding);

    const personaName = await this.resolvePersonaName(ctx);

    let { intent, inputTokens, outputTokens } =
      await this.interpretAction.execute({
        requestId: ctx.requestId,
        filters: ctx.filters,
        model: ctx.model,
        messages: ctx.request.messages,
        keepAlive: ctx.request.keep_alive,
        think: ctx.request.think,
        numCtx: ctx.request.options?.num_ctx,
        abortSignal: ctx.abortSignal,
        language: ctx.filters.language,
        personaName,
        onIntent: (intent) => {
          ctx.outputs.intent = intent;
        },
        onDomainPlan: (plan) => this.recordDomainPlan(ctx, plan),
        onReasoningDelta: (delta) => this.emitReasoningDelta(ctx, delta),
      });

    // The classifier wants to ask the user. Before honoring that, probe the
    // user's memory and give the classifier one more pass with the probe in
    // hand — a reference that looks ambiguous in the transcript alone is often
    // resolvable from what the user told us before.
    if (intent.needsClarification) {
      const resolved = await this.resolveClarificationWithMemory(
        ctx,
        intent,
        personaName,
      );
      if (resolved) {
        intent = resolved.intent;
        inputTokens = (inputTokens ?? 0) + (resolved.inputTokens ?? 0);
        outputTokens = (outputTokens ?? 0) + (resolved.outputTokens ?? 0);
      }
    }

    this.enforceImageRequiredGuardrail(ctx, intent);
    this.enforceVisionSupport(ctx, intent);
    this.normalizeMediaCounts(ctx, intent);

    if (intent.needsClarification && intent.clarificationQuestion) {
      intent.clarificationQuestion = await this.localizeClarificationQuestion(
        ctx,
        intent.clarificationQuestion,
        intent.language ?? undefined,
      );
    }

    ctx.outputs.intent = intent;
    ctx.outputs.inputTokens = inputTokens;
    ctx.outputs.outputTokens = outputTokens;

    if (intent.needsClarification && intent.clarificationQuestion) {
      this.logger.info(InterpretStepService.name, {
        msg: 'Model asked a clarifying question',
        requestId: ctx.requestId,
        step: 'interpret',
        clarificationQuestion: intent.clarificationQuestion,
        language: intent.language,
        template: intent.template,
      });
      ctx.done = true;
      ctx.doneReason = 'clarification';
    } else {
      this.logger.info(InterpretStepService.name, {
        msg: 'Intent finalized',
        requestId: ctx.requestId,
        step: 'interpret',
        language: intent.language,
        template: intent.template,
        prompt: intent.prompt,
        tools: intent.tools,
        contextSummary: intent.contextSummary,
        needsClarification: intent.needsClarification,
      });
    }
  }

  /**
   * Store only the final server-compiled request records. These records are
   * deliberately inert until isolated workers and durable dispatch arrive.
   */
  private recordDomainPlan(
    ctx: HarnessContext,
    plan: CompiledDomainPlan,
  ): void {
    ctx.outputs.selectedPlan = plan.units;
    ctx.outputs.domainDependencies = plan.dependencies;
    ctx.outputs.domainSubscriptions = plan.subscriptions;
  }

  /**
   * Second-chance interpretation: when the classifier wants to clarify, probe
   * the user's fact partition and re-run the classifier with the probe block
   * injected. Returns the resolved intent (and its token cost) when the probe
   * let the classifier proceed; undefined when memory is out of scope, empty,
   * or still ambiguous.
   */
  private async resolveClarificationWithMemory(
    ctx: HarnessContext,
    firstPass: IntentResult,
    personaName?: string,
  ): Promise<InterpretResult | undefined> {
    const memoryPartition = ctx.memoryPartition ?? ctx.sessionId;
    if (!memoryPartition) return undefined;

    const query = this.buildProbeQuery(ctx, firstPass);
    if (!query) return undefined;

    const hits = await this.memoryRecords.searchByText({
      memoryPartition,
      text: query,
      limit: 5,
    });
    const probeSection = buildMemoryProbeSection(hits);

    // Synopsis probe: the Raptor layer — community summaries over clusters.
    // A cross-cutting question vector-matches the community summary even
    // when no single record ranks highly (≤2 hits per lane: the user's
    // partition scope plus the global encyclopedia synopses).
    const [partitionSynopses, encyclopediaSynopses] = await Promise.all([
      this.memorySynopses.searchSynopses({
        memoryPartition,
        text: query,
        limit: 2,
      }),
      this.memorySynopses.searchSynopses({ text: query, limit: 2 }),
    ]);
    const synopsisSection = buildSynopsisProbeSection([
      ...partitionSynopses,
      ...encyclopediaSynopses,
    ]);

    // Episode probe: the AI's short-term memory of past turns (cognition
    // lane) — resolves references to "the thing we were working on" that the
    // fact partition never captured. Recency-blended, topic-matched.
    const cognitionKey =
      ctx.memoryCognition ?? ctx.memoryPartition ?? ctx.sessionId;
    const episodeProbeLimit = await this.resolveEpisodeProbeLimit();
    const episodeHits =
      cognitionKey && episodeProbeLimit > 0
        ? await this.memoryRecords.searchByText({
            memoryCognition: cognitionKey,
            text: query,
            tags: [EPISODE_TAG],
            recency: true,
            limit: episodeProbeLimit,
          })
        : [];
    const episodeSection = episodeHits.length
      ? `RECENT CONVERSATIONS — what you and the user were working on in recent turns (topic-matched):\n${episodeHits.map((hit) => `- ${hit.text}`).join('\n')}`
      : undefined;

    // Cognition profile: the AI's derived model of the user — the third
    // probe layer, so the classifier resolves references against what the AI
    // LEARNED (interests, traits, standing context), not just what was said.
    const profileSection = await this.probeCognitionProfile(cognitionKey);

    const combinedProbe = [
      probeSection,
      synopsisSection,
      episodeSection,
      profileSection,
    ]
      .filter(Boolean)
      .join('\n\n');
    if (!combinedProbe) return undefined;

    let result: InterpretResult;
    try {
      result = await this.interpretAction.execute({
        requestId: ctx.requestId,
        filters: ctx.filters,
        model: ctx.model,
        messages: ctx.request.messages,
        keepAlive: ctx.request.keep_alive,
        think: ctx.request.think,
        numCtx: ctx.request.options?.num_ctx,
        abortSignal: ctx.abortSignal,
        language: ctx.filters.language,
        memoryProbe: combinedProbe,
        personaName,
        onIntent: (intent) => {
          ctx.outputs.intent = intent;
        },
        onDomainPlan: (plan) => this.recordDomainPlan(ctx, plan),
        onReasoningDelta: (delta) => this.emitReasoningDelta(ctx, delta),
      });
    } catch (error) {
      // A failed second pass must not turn a clarification into a hard error
      // — fall back to the first-pass question.
      this.logger.warn(InterpretStepService.name, {
        msg: 'Memory-probe reinterpretation failed; keeping clarification',
        requestId: ctx.requestId,
        step: 'interpret',
        err: error instanceof Error ? error : new Error(String(error)),
      });
      return undefined;
    }

    if (result.intent.needsClarification) {
      this.logger.info(InterpretStepService.name, {
        msg: 'Memory probe did not resolve ambiguity',
        requestId: ctx.requestId,
        step: 'interpret',
        probeHits: hits.length,
      });
      return undefined;
    }

    this.logger.info(InterpretStepService.name, {
      msg: 'Ambiguity resolved from memory probe',
      requestId: ctx.requestId,
      step: 'interpret',
      probeHits: hits.length,
      template: result.intent.template,
    });
    return {
      intent: result.intent,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
    };
  }

  /**
   * The cognition-profile probe layer: the AI's derived understanding of the
   * user (user-side profile only — persona/corrections are the AI's own
   * identity/rules, never routing data). Silent undefined on any failure —
   * personalization is a bonus layer, never a failed clarification.
   */
  private async probeCognitionProfile(
    cognitionKey: string | undefined,
  ): Promise<string | undefined> {
    if (!cognitionKey) return undefined;
    try {
      const snapshot = await this.memoryCognition.getCognition(cognitionKey);
      if (!snapshot.profile) return undefined;
      const { userProfile } = splitCognitionProfile(
        JSON.parse(snapshot.profile) as Record<string, unknown>,
      );
      return userProfile
        ? buildCognitionProfileSection(
            JSON.stringify({
              // Heat precedes the profile so the prompt's character cap
              // cannot truncate every weight on a large profile.
              ...(Object.keys(snapshot.profileHeat ?? {}).length > 0
                ? { retrievalHeat: snapshot.profileHeat }
                : {}),
              ...userProfile,
            }),
          )
        : undefined;
    } catch {
      return undefined;
    }
  }

  /**
   * Probe query: the latest user text plus the first pass's contextSummary
   * (when present) — the summary already resolves short follow-ups, so it
   * sharpens the semantic search for the concrete subject.
   */
  private buildProbeQuery(ctx: HarnessContext, intent: IntentResult): string {
    const latest =
      this.findLatestUserText(ctx.request.messages) ?? ctx.lastUserPrompt ?? '';
    const summary = intent.contextSummary?.trim();
    return summary ? `${latest}\n${summary}` : latest;
  }

  /**
   * The AI's own name from the cognition persona, when the user has set one.
   * Injected into the classifier so a bare address ("Shinku?") is recognized
   * as a direct call to the AI, not a familiarity question about a public
   * figure. Best-effort — a read failure degrades to no name, never a failed
   * turn.
   */
  private async resolvePersonaName(
    ctx: HarnessContext,
  ): Promise<string | undefined> {
    const cognitionKey =
      ctx.memoryCognition ?? ctx.memoryPartition ?? ctx.sessionId;
    if (!cognitionKey) return undefined;
    try {
      const snapshot = await this.memoryCognition.getCognition(cognitionKey);
      const profile = snapshot.profile
        ? (JSON.parse(snapshot.profile) as Record<string, unknown> | undefined)
        : undefined;
      const { persona } = splitCognitionProfile(profile);
      const name = persona?.name;
      return typeof name === 'string' && name.trim() ? name.trim() : undefined;
    } catch {
      return undefined;
    }
  }

  /**
   * The effective episode probe limit (system variable) for the clarification
   * probe. Best-effort — a read failure falls back to the built-in default.
   */
  private async resolveEpisodeProbeLimit(): Promise<number> {
    try {
      const overrides = await this.memoryOverrides.getOverrides();
      return overrides.episodeProbeLimit ?? EPISODE_PROBE_LIMIT;
    } catch {
      return EPISODE_PROBE_LIMIT;
    }
  }

  private async emitStatus(ctx: HarnessContext, key: string): Promise<void> {
    await emitHarnessEvent(
      this.io,
      ctx.event,
      ctx.roomId,
      ctx.requestId,
      HARNESS_EVENT_TYPES.activity,
      {
        template: ctx.outputs.intent?.template,
        key,
        language: resolveHarnessActivityLanguage(ctx),
      },
    );
  }

  private async emitReasoningDelta(
    ctx: HarnessContext,
    reasoningDelta: string,
  ): Promise<void> {
    await emitHarnessEvent(
      this.io,
      ctx.event,
      ctx.roomId,
      ctx.requestId,
      HARNESS_EVENT_TYPES.delta,
      {
        template: ctx.outputs.intent?.template,
        channel: 'reasoning',
        text: reasoningDelta,
        language: resolveHarnessActivityLanguage(ctx),
      },
    );
  }

  private normalizeMediaCounts(
    ctx: HarnessContext,
    intent: NonNullable<HarnessContext['outputs']['intent']>,
  ): void {
    // Counts are only set when the user explicitly requests a number.
    // A value of 0 means "use the system-configured default".
    intent.imageCount = Math.max(0, intent.imageCount ?? 0);
    intent.videoCount = Math.max(0, intent.videoCount ?? 0);
  }

  private enforceVisionSupport(
    ctx: HarnessContext,
    intent: NonNullable<HarnessContext['outputs']['intent']>,
  ): void {
    if (!ctx.visionExcluded) return;

    intent.template = 'text';
    intent.prompt = 'default';
    intent.tools = [];
    intent.plan = {};
    intent.needsClarification = false;
    intent.clarificationQuestion = undefined;
  }

  private enforceImageRequiredGuardrail(
    ctx: HarnessContext,
    intent: NonNullable<HarnessContext['outputs']['intent']>,
  ): void {
    if (!isImageTaskTemplate(intent.template)) return;

    const hasImages = ctx.buffers.length > 0 || ctx.processedMeta.length > 0;
    if (hasImages) {
      // Images are present. Trust the classifier's intent: the model already
      // selected describe/compare/ocr and decided whether tools are needed.
      intent.needsClarification = false;
      intent.clarificationQuestion = undefined;
      return;
    }

    // No images attached. A classifier-set clarification is respected — the
    // model may have decided the user meant a previously discussed image and
    // should re-attach it; that question is localized and shown as asked.
    if (intent.needsClarification) return;

    // Otherwise the classifier misused an image-only template for a request
    // that has no image semantics (e.g. an informational comparison). Mirror
    // the prompt's guardrail: downgrade to a text template instead of asking
    // the user to attach an image they never intended to send.
    const fallbackTemplate = IMAGE_REQUIRED_TEMPLATE_FALLBACKS[intent.template];
    this.logger.warn(InterpretStepService.name, {
      msg: 'Image-only template downgraded',
      requestId: ctx.requestId,
      step: 'interpret',
      template: intent.template,
      fallbackTemplate,
    });
    intent.template = fallbackTemplate;
    intent.prompt = 'default';
    intent.plan = {};
  }

  private async localizeClarificationQuestion(
    ctx: HarnessContext,
    englishQuestion: string,
    language?: string,
  ): Promise<string> {
    const code = language?.trim().toLowerCase() ?? '';
    if (code === 'en') return englishQuestion;

    const latestUserMessage = this.findLatestUserText(ctx.request.messages);

    try {
      const { text } = await this.aiSdkService.generateChat({
        model: ctx.model,
        messages: [
          {
            role: 'system',
            content: buildClarificationTranslationSystemPrompt(language),
          },
          {
            role: 'user',
            content: buildClarificationTranslationUserPrompt(
              englishQuestion,
              latestUserMessage,
            ),
          },
        ],
        providerOptions: buildProviderOptions({
          keepAlive: ctx.request.keep_alive,
          numCtx: ctx.request.options?.num_ctx,
        }),
        abortSignal: ctx.abortSignal,
      });
      const trimmed = text.trim();
      return trimmed || englishQuestion;
    } catch (error) {
      this.logger.warn(InterpretStepService.name, {
        msg: 'Clarification localization failed; using original text',
        requestId: ctx.requestId,
        step: 'interpret',
        language,
        original: englishQuestion,
        err: error instanceof Error ? error : new Error(String(error)),
      });
      return englishQuestion;
    }
  }

  private findLatestUserText(
    messages: HarnessContext['request']['messages'],
  ): string | undefined {
    for (let i = messages.length - 1; i >= 0; i--) {
      const message = messages[i];
      if (
        message.role === 'user' &&
        message.content &&
        !message.content.startsWith('Image(s):')
      ) {
        return message.content;
      }
    }
    return undefined;
  }
}
