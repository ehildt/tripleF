import { Inject, Injectable } from '@nestjs/common';
import {
  COGNITION_PURGE_BATCH,
  CONVICTION_TAGS,
  CONVICTION_TEXT_LIMIT,
  EPISODE_TAGS,
  EPISODE_TEXT_LIMIT,
  INSIGHT_TAGS,
  INSIGHT_TEXT_LIMIT,
  INSIGHTS_MAX_PER_TURN,
  type MemoryCognitionProfile,
  type MemoryProfileInsight,
  normalizeInsightPath,
  parseStoredProfile,
  pruneProfileTopic,
} from '@triplef/agent/schemas';

import { MemoryCognitionProfileRepository } from '../../persistence/services/memory-cognition-profile.repository.js';
import { VECTOR_DATABASE_CONFIG } from '../../vector-database/constants/vector-database.constants.js';
import { deterministicPointId } from '../../vector-database/helpers/deterministic-point-id.helper.js';
import type { MemoryPoint } from '../../vector-database/models/memory.model.js';
import type { VectorDatabaseConfig } from '../../vector-database/models/vector-database-config.model.js';
import { EmbeddingService } from '../../vector-database/services/embedding.service.js';
import { MemoryRepository } from '../../vector-database/services/memory.repository.js';
import { mapInsightToItem } from '../helpers/map-insight-to-item.helper.js';
import { mapItemToPoint } from '../helpers/map-item-to-point.helper.js';

import type {
  CognitionDeleteInput,
  CognitionDeleteResult,
  CognitionScope,
  CognitionSynthesisStatement,
} from './memory-cognition.service.types.js';

/**
 * The AI's cognition lane (`memory_cognition` space): the assistant's
 * accumulated understanding of the user in two forms — ONE structured profile
 * document (stable traits, preferences, goals; always-on respond context)
 * and any number of derived insight records (topic-specific understanding,
 * probed by embedding at respond time). Both live next to (never inside) the
 * user's fact partition and share the `cognition` tag family.
 *
 * The profile document is the routing map and lives in Postgres (one row per
 * space, merged in code, atomically upserted); the insights are the depth
 * behind its topics and live in Qdrant (deterministic ids, `path` payload
 * pointing back into the profile, embedded for the respond-time probe).
 * Insights dedupe by text (deterministic id), so repeats are no-op
 * overwrites. Disclosure is a plain read — the user can always ask what the
 * AI thinks of them and get this space quoted.
 */
@Injectable()
export class MemoryCognitionService {
  constructor(
    private readonly embeddingService: EmbeddingService,
    private readonly memoryRepository: MemoryRepository,
    private readonly profileRepository: MemoryCognitionProfileRepository,
    @Inject(VECTOR_DATABASE_CONFIG)
    private readonly config: VectorDatabaseConfig,
  ) {}

  /**
   * The current structured profile document for a cognition space, when one
   * exists. Postgres is the source of truth; on a miss the legacy Qdrant
   * profile point (pre-migration deployments) is read, backfilled into
   * Postgres and dropped — self-healing, no data loss, no migration script.
   */
  async getProfile(
    memoryCognition: string,
  ): Promise<MemoryCognitionProfile | undefined> {
    const row = await this.profileRepository.findBySpace(memoryCognition);
    if (row) return row.profile as MemoryCognitionProfile;
    return this.migrateLegacyProfile(memoryCognition);
  }

  /** True when the space holds at least one probed insight — the cheap gate that keeps the respond-time probe off cold spaces (no embed round-trip until cognition exists). */
  async hasInsights(memoryCognition: string): Promise<boolean> {
    const [first] = await this.memoryRepository.listMemory({
      memoryCognition,
      // The distinguishing tag: episodes share the 'cognition' tag, so an
      // any-match over INSIGHT_TAGS would also match episodes.
      tags: ['insight'],
      limit: 1,
    });
    return first !== undefined;
  }

  /** The derived insight records of a cognition space (newest first is not guaranteed — this is the management/listing read). */
  async listInsights(
    memoryCognition: string,
    limit = 100,
  ): Promise<MemoryPoint[]> {
    return this.memoryRepository.listMemory({
      memoryCognition,
      // The distinguishing tag: episodes share the 'cognition' tag, so an
      // any-match over INSIGHT_TAGS would also match episodes.
      tags: ['insight'],
      limit,
    });
  }

  /**
   * Aggregate insight heat by profile routing path, then normalize the
   * hottest path to 1 with square-root dampening. Only positive paths are
   * returned: an absent path is cold and neutral, never evidence that the
   * profile value is wrong. This is a read-time projection; stored profile
   * JSON and insight records stay unchanged.
   */
  calcProfileHeat(insights: readonly MemoryPoint[]): Record<string, number> {
    const totals = new Map<string, number>();
    for (const insight of insights) {
      const amount = insight.heatAmount ?? 0;
      if (!insight.path || amount <= 0) continue;
      totals.set(insight.path, (totals.get(insight.path) ?? 0) + amount);
    }
    const max = Math.max(0, ...totals.values());
    if (max === 0) return {};
    return Object.fromEntries(
      [...totals].map(([path, amount]) => [path, Math.sqrt(amount / max)]),
    );
  }

  /** The conviction records of a cognition space (the synthesized user/self-model conclusions — the management/listing read). */
  async listConvictions(
    memoryCognition: string,
    limit = 100,
  ): Promise<MemoryPoint[]> {
    return this.memoryRepository.listMemory({
      memoryCognition,
      // The distinguishing tag: insights/episodes share the 'cognition' tag,
      // so convictions filter on 'conviction' alone.
      tags: ['conviction'],
      limit,
    });
  }

  /**
   * Persist the space's structured profile — one atomic Postgres row upsert
   * (create or update), never a whole-document replace from a model verdict.
   * Callers hand this the MERGED document — patches are resolved in code
   * (mergeCognitionProfiles), never at the storage layer. Serialized size is
   * capped by the caller-provided limit (the memoryCognitionLimit system
   * variable); over-cap writes throw so the caller keeps the old document.
   * No embedding: the profile is always-on routing context, never probed —
   * the old Qdrant profile vector was dead weight and its embed round-trip a
   * write-failure mode. Throws when the feature is off — callers catch.
   */
  async storeProfile(
    scope: CognitionScope,
    profile: MemoryCognitionProfile,
    limit: number,
  ): Promise<string> {
    if (!this.config.enabled) {
      throw new Error('Memory feature is disabled');
    }
    const text = JSON.stringify(profile);
    if (text.length > limit) {
      throw new Error(
        `Cognition profile exceeds the ${limit}-character cap — the memoryCognitionLimit system variable is the valve`,
      );
    }
    await this.profileRepository.upsert(
      scope.memoryCognition,
      profile as Record<string, unknown>,
      {
        sessionId: scope.sessionId,
        conversationId: scope.conversationId,
        requestId: scope.requestId,
      },
    );
    return scope.memoryCognition;
  }

  /**
   * Store newly derived insight records (one Qdrant point per insight, id
   * seeded on the text itself so repeats overwrite silently). `path` pins
   * the insight to the profile facet it deepens (`likes.cars`) for the
   * respond-time probe's query shaping; paths are normalized to the
   * canonical probe format (lowercase, dash-joined segments — see
   * normalizeInsightPath), so repeats also self-heal previously
   * mis-formatted paths. Returns how many were written. Throws when the
   * feature is off or the embed fails — callers catch.
   */
  async upsertInsights(
    scope: CognitionScope,
    insights: MemoryProfileInsight[],
  ): Promise<number> {
    if (!this.config.enabled) {
      throw new Error('Memory feature is disabled');
    }
    const items = insights
      .map(mapInsightToItem)
      .filter((insight) => insight.text.length > 0)
      .slice(0, INSIGHTS_MAX_PER_TURN);
    if (items.length === 0) return 0;

    const vectors = await this.embeddingService.embed(
      items.map((i) => i.text),
      'document',
    );
    if (vectors.length !== items.length) {
      throw new Error('Embedding returned fewer vectors than insights');
    }

    const points = items.map((item, index) =>
      mapItemToPoint(item, index, vectors, scope.memoryCognition),
    );
    await this.memoryRepository.upsertBatch({
      memoryCognition: scope.memoryCognition,
      role: 'assistant',
      sessionId: scope.sessionId,
      conversationId: scope.conversationId,
      requestId: scope.requestId,
      points,
    });
    return points.length;
  }

  /**
   * Store one derived insight (manual ingest via `POST /memory/cognition/insights`)
   * — a single
   * Qdrant point in the cognition space, id seeded on the text so repeats
   * overwrite silently. Returns the point id. Throws when the feature is off
   * or the embed fails — callers catch.
   */
  async storeInsight(
    scope: CognitionScope,
    insight: MemoryProfileInsight,
  ): Promise<string> {
    if (!this.config.enabled) {
      throw new Error('Memory feature is disabled');
    }
    const text = insight.text.trim().slice(0, INSIGHT_TEXT_LIMIT);
    if (!text) throw new Error('Nothing to remember — insight text is empty');

    const [vector] = await this.embeddingService.embed([text], 'document');
    if (!vector) throw new Error('Embedding returned no vector');

    const id = deterministicPointId(
      `${scope.memoryCognition}|cognition|insight|${text}`,
    );
    await this.memoryRepository.upsertBatch({
      memoryCognition: scope.memoryCognition,
      role: 'assistant',
      sessionId: scope.sessionId,
      conversationId: scope.conversationId,
      requestId: scope.requestId,
      points: [
        {
          id,
          vector,
          text,
          tags: [...INSIGHT_TAGS],
          path: normalizeInsightPath(insight.path),
        },
      ],
    });
    return id;
  }

  /**
   * Store synthesized conviction records (one Qdrant point per conviction,
   * id seeded on the text so repeats overwrite silently). A conviction is a
   * durable conclusion the conviction-synthesis pass derived about the
   * user/self model; `evidenceIds` cite the partition facts it rests on and
   * drive the drift sweep (a conviction whose evidence goes stale is
   * superseded). Convictions ARE constellation nodes of the cognition lane —
   * they accrue semantic edges like insights. Throws when the feature is
   * off or the embed fails — callers catch.
   */
  async upsertConvictions(
    scope: CognitionScope,
    convictions: CognitionSynthesisStatement[],
  ): Promise<number> {
    if (!this.config.enabled) {
      throw new Error('Memory feature is disabled');
    }
    const items = convictions
      .map((conviction) => ({
        text: conviction.text.trim().slice(0, CONVICTION_TEXT_LIMIT),
        evidenceIds: conviction.evidenceIds,
      }))
      .filter((conviction) => conviction.text.length > 0);
    if (items.length === 0) return 0;

    const vectors = await this.embeddingService.embed(
      items.map((item) => item.text),
      'document',
    );
    if (vectors.length !== items.length) {
      throw new Error('Embedding returned fewer vectors than convictions');
    }

    await this.memoryRepository.upsertBatch({
      memoryCognition: scope.memoryCognition,
      role: 'assistant',
      sessionId: scope.sessionId,
      conversationId: scope.conversationId,
      requestId: scope.requestId,
      points: items.map((item, index) => ({
        id: deterministicPointId(
          `${scope.memoryCognition}|cognition|conviction|${item.text}`,
        ),
        vector: vectors[index],
        text: item.text,
        tags: [...CONVICTION_TAGS],
        evidenceIds: item.evidenceIds,
      })),
    });
    return items.length;
  }

  /**
   * Store one episode — a single sentence on what a turn was about, the
   * short-term conversation memory. One Qdrant point per turn (id seeded on
   * the turn's request id, so a retried job overwrites in place rather than
   * duplicating); `created_at` is stamped at upsert so the respond-time
   * probe can recency-blend the ranking. Returns 1 when written, 0 when the
   * episode was empty. Throws when the feature is off or the embed fails.
   */
  async upsertEpisode(scope: CognitionScope, episode: string): Promise<number> {
    if (!this.config.enabled) {
      throw new Error('Memory feature is disabled');
    }
    const text = episode.trim().slice(0, EPISODE_TEXT_LIMIT);
    if (!text) return 0;

    const vectors = await this.embeddingService.embed([text], 'document');
    if (vectors.length !== 1) {
      throw new Error('Embedding returned no vector for the episode');
    }

    const seed = scope.requestId
      ? `${scope.memoryCognition}|cognition|episode|${scope.requestId}`
      : `${scope.memoryCognition}|cognition|episode|${text}`;
    await this.memoryRepository.upsertBatch({
      memoryCognition: scope.memoryCognition,
      role: 'assistant',
      sessionId: scope.sessionId,
      conversationId: scope.conversationId,
      requestId: scope.requestId,
      // Episodes are short-term conversation memory, not constellation
      // nodes — they must not accrue semantic edges.
      skipLinks: true,
      points: [
        {
          id: deterministicPointId(seed),
          vector: vectors[0],
          text,
          tags: [...EPISODE_TAGS],
        },
      ],
    });
    return 1;
  }

  /**
   * Targeted cognition delete (the agentic `memory-cognition-delete` tool /
   * REST text-delete in cognition mode): removes one verbatim insight record
   * (exact text identity — insights dedupe by text, so repeats never stack)
   * and/or prunes one routing topic from the profile document ("likes.jazz"
   * drops "jazz" from likes). Insights only — episodes share the space but
   * are activity, never preference depth. The per-item counterpart to the
   * deleteCognition wipe; returns the removed texts and pruned topics for
   * transparent confirmation — all-empty is an honest miss.
   */
  async deleteCognitionRecords(
    input: CognitionDeleteInput,
  ): Promise<CognitionDeleteResult> {
    const removed: string[] = [];
    const pruned: string[] = [];

    if (input.text) {
      const matches = await this.memoryRepository.listMemory({
        memoryCognition: input.memoryCognition,
        // The distinguishing tag: episodes share the 'cognition' tag, so an
        // any-match over INSIGHT_TAGS would also match episodes.
        tags: ['insight'],
        text: input.text,
      });
      await this.memoryRepository.deleteByIds(matches.map((point) => point.id));
      removed.push(...matches.map((point) => point.text));
    }

    if (input.path) {
      const profile = await this.getProfile(input.memoryCognition);
      if (profile) {
        const outcome = pruneProfileTopic(profile, input.path);
        // Same reference means the path matched nothing — no store round-trip.
        if (outcome.removed) {
          await this.profileRepository.upsert(
            input.memoryCognition,
            outcome.profile as Record<string, unknown>,
            {},
          );
          pruned.push(outcome.removed);
        }
      }
    }

    return { deleted: removed.length, texts: removed, pruned };
  }

  /**
   * Forget the AI's understanding of the user — purges the WHOLE cognition
   * space: the Postgres profile row plus every Qdrant point (insights and
   * any legacy profile point). Returns the removed texts for transparent
   * confirmation; empty when the space held nothing.
   */
  async deleteCognition(memoryCognition: string): Promise<string[]> {
    const removed: string[] = [];
    // Batch loop: spaces can outgrow one listing page once insights accrue.
    for (;;) {
      const batch = await this.memoryRepository.listMemory({
        memoryCognition,
        limit: COGNITION_PURGE_BATCH,
      });
      if (batch.length === 0) break;
      await this.memoryRepository.deleteByIds(batch.map((point) => point.id));
      removed.push(...batch.map((point) => point.text));
    }
    await this.profileRepository.deleteBySpace(memoryCognition);
    return removed;
  }

  /**
   * Legacy migration: the profile used to live as a Qdrant point tagged
   * `cognition/profile` (whole-document replace, deterministic id). Read it,
   * backfill the Postgres row, drop the Qdrant point — one visit, then the
   * row is the single source of truth. Returns the parsed document (or
   * undefined when the space never had one).
   */
  private async migrateLegacyProfile(
    memoryCognition: string,
  ): Promise<MemoryCognitionProfile | undefined> {
    // Filter on the 'profile' tag ALONE: the legacy profile point is the
    // only point carrying it (insight points are ['cognition','insight']),
    // while any-matching the full cognition tag set could land on an insight
    // point first in scroll order and misfire the migration.
    const [legacy] = await this.memoryRepository.listMemory({
      memoryCognition,
      tags: ['profile'],
      limit: 1,
    });
    if (!legacy) return undefined;
    const profile = parseStoredProfile(legacy.text);
    if (profile && Object.keys(profile).length > 0) {
      await this.profileRepository.upsert(memoryCognition, profile, {
        sessionId: legacy.sessionId,
        conversationId: legacy.conversationId,
        requestId: legacy.requestId,
      });
    }
    // Either way the legacy point is consumed — the row is authoritative
    // from here on (an empty stored point is meaningless either way).
    await this.memoryRepository.deleteByIds([legacy.id]);
    return profile && Object.keys(profile).length > 0 ? profile : undefined;
  }
}
