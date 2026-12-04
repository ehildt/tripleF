import { Inject, Injectable } from '@nestjs/common';
import {
  buildClusterSummaryPrompt,
  MEMORY_CLUSTER_INSTRUCTIONS,
} from '@triplef/agent/prompts';
import type { MemoryClusterSummary } from '@triplef/agent/schemas';
import { AiSdkService } from '@triplef/ai-sdk';
import { CoreLoggerService } from '@triplef/core-logger';

import { OllamaConfigService } from '../../../../ollama/configs/ollama-config.service.js';
import { buildProviderOptions } from '../../../../ollama/helpers/provider-options.helper.js';
import { MemoryClusterRepository } from '../../../../persistence/services/memory-cluster.repository.js';
import type {
  MemoryClusterRecord,
  MemoryClusterRow,
} from '../../../../persistence/services/memory-cluster.repository.types.js';
import { MemoryLinkRepository } from '../../../../persistence/services/memory-link.repository.js';
import { MemoryMainNodeRepository } from '../../../../persistence/services/memory-main-node.repository.js';
import type { MemoryMainNodeRow } from '../../../../persistence/services/memory-main-node.repository.types.js';
import {
  clampClusterMinMembers,
  CLUSTER_MEMBER_TEXT_LIMIT,
  type MemoryClusterLane,
} from '../../../../vector-database/constants/cluster.constant.js';
import { VECTOR_DATABASE_CONFIG } from '../../../../vector-database/constants/vector-database.constants.js';
import type { MemoryClusterJobData } from '../../../../vector-database/models/memory.model.js';
import type { VectorDatabaseConfig } from '../../../../vector-database/models/vector-database-config.model.js';
import { EmbeddingService } from '../../../../vector-database/services/embedding.service.js';
import { EncyclopediaRepository } from '../../../../vector-database/services/encyclopedia.repository.js';
import { synopsisText } from '../../../../vector-database/services/helpers/synopsis-text.helper.js';
import { MemoryRepository } from '../../../../vector-database/services/memory.repository.js';
import { MemoryOverridesService } from '../../../../vector-database/services/memory-overrides.service.js';
import { SynopsisRepository } from '../../../../vector-database/services/synopsis.repository.js';
import type { SynopsisPoint } from '../../../../vector-database/services/synopsis.repository.types.js';
import {
  type ClusterPoint,
  detectClusters,
} from '../../../helpers/detect-clusters.helper.js';
import { groupMainNodeLeaves } from '../../../helpers/group-main-node-leaves.helper.js';

import { buildPairwiseEdges } from './helpers/build-pairwise-edges.helper.js';
import { existingFingerprintOf } from './helpers/existing-fingerprint-of.helper.js';
import { fallbackTitle } from './helpers/fallback-title.helper.js';
import { fallbackTitleOfClusters } from './helpers/fallback-title-of-clusters.helper.js';
import { modalCategory } from './helpers/modal-category.helper.js';
import { parseMemoryClusterSummary } from './helpers/parse-memory-cluster-summary.helper.js';
import { synopsisPointId } from './helpers/synopsis-point-id.helper.js';

/**
 * One scrolled scope point: the cluster-detection input plus the fields the
 * main-node grouping keys off (partition: subject; encyclopedia: topic,
 * document title, source domain, uploaded-document flag).
 */
type ScopePoint = ClusterPoint & {
  /** Coarse community label supplied by extraction or classification. */
  community?: string;
  /** Subject used to group partition-lane main-node leaves. */
  subject?: string;
  /** Topic used to group encyclopedia-lane main-node leaves. */
  topic?: string;
  /** Source document title used by encyclopedia grouping. */
  title?: string;
  /** Source domain used by encyclopedia grouping. */
  domain?: string;
  /** Original upload hash identifying document-derived points. */
  originalHash?: string;
};

/** Inputs for constructing the hierarchy above the leaf clusters. */
interface BuildSynopsisLevelsParams {
  /** Repository lane whose scope is being clustered. */
  lane: MemoryClusterLane;
  /** Qdrant collection backing the selected lane. */
  collection: string;
  /** Partition or encyclopedia scope being summarized. */
  scopeKey: string;
  /** Stable seed for deterministic cluster identifiers. */
  scopeSeed: string;
  /** Model used for newly required summaries. */
  model: string;
  /** Minimum structural cluster size after clamping. */
  minMembers: number;
  /** Leaf rows that form the base of the synopsis hierarchy. */
  baseRows: MemoryClusterRow[];
  /** Existing rows keyed by level and membership fingerprint. */
  existingByFingerprint: Map<string, MemoryClusterRecord>;
}

/** Detected cluster at one synopsis level above the leaf rows. */
interface DetectedSynopsisCluster {
  /** Deterministic upper-level cluster identifier. */
  id: string;
  /** Hash of the sorted child cluster identifiers. */
  fingerprint: string;
  /** Child cluster identifiers belonging to this upper-level cluster. */
  memberIds: string[];
  /** Number of child clusters in the upper-level cluster. */
  memberCount: number;
}

/** Inputs for constructing one upper-level cluster row. */
interface BuildUpperClusterRowParams {
  /** Repository lane whose scope is being clustered. */
  lane: MemoryClusterLane;
  /** Qdrant collection backing the selected lane. */
  collection: string;
  /** Partition or encyclopedia scope being summarized. */
  scopeKey: string;
  /** Model used when the changed cluster needs a new summary. */
  model: string;
  /** Hierarchy depth of the upper-level row. */
  depth: number;
  /** Detected upper-level cluster identity and membership. */
  cluster: DetectedSynopsisCluster;
  /** Lower-level rows belonging to the upper-level cluster. */
  members: MemoryClusterRow[];
  /** Existing rows keyed by level and membership fingerprint. */
  existingByFingerprint: Map<string, MemoryClusterRecord>;
}

/** Inputs for refreshing the scope's main-node title tier. */
interface SyncMainNodesParams {
  /** Repository lane whose main nodes are being refreshed. */
  lane: MemoryClusterLane;
  /** Qdrant collection backing the selected lane. */
  collection: string;
  /** Partition or encyclopedia scope being refreshed. */
  scopeKey: string;
  /** Model used for changed main-node summaries. */
  model: string;
  /** Full set of scope points available for main-node grouping. */
  points: ScopePoint[];
}

/** Counts produced by the main-node refresh. */
interface MainNodeSyncResult {
  /** Number of persisted main-node rows. */
  rows: number;
  /** Number of rows that required a fresh LLM summary. */
  summarized: number;
}

/**
 * Cluster-detection + summarization job handler (vectorize queue): the
 * graph-structure pass that clusters one scope's link graph (semantic +
 * topical + evidence edges) into clusters and summarizes each one into a
 * title + summary — the cluster "report" that lets retrieval answer
 * cross-cutting questions without reading every member.
 *
 * Every point ends up in exactly one cluster (no lone facts): connected
 * components of at least `minMembers` become structural clusters, and
 * singletons are absorbed into their nearest cluster by cosine similarity
 * (category grouping is the cold-scope fallback when there are no edges).
 *
 * Drift-aware re-summarization (MS GraphRAG's own lesson): the full scope is
 * recomputed each run, but a cluster whose membership fingerprint is
 * unchanged keeps its stored title/summary — only changed clusters hit
 * the LLM. The scope's rows are replaced atomically, so stale fingerprints
 * never linger.
 *
 * Failure philosophy (matches the other sweeps): Qdrant/Postgres errors
 * propagate to BullMQ (retry); an unparseable summary for a cluster falls
 * back to a category-derived title with an empty summary (the row still
 * exists, the next run re-summarizes it).
 */
@Injectable()
export class MemoryClusterJobService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly aiSdkService: AiSdkService,
    private readonly ollamaConfigService: OllamaConfigService,
    private readonly memoryRepository: MemoryRepository,
    private readonly encyclopediaRepository: EncyclopediaRepository,
    private readonly links: MemoryLinkRepository,
    private readonly clusters: MemoryClusterRepository,
    private readonly mainNodes: MemoryMainNodeRepository,
    private readonly synopses: SynopsisRepository,
    private readonly embeddingService: EmbeddingService,
    private readonly overrides: MemoryOverridesService,
    @Inject(VECTOR_DATABASE_CONFIG)
    private readonly config: VectorDatabaseConfig,
  ) {}

  async execute(data: MemoryClusterJobData): Promise<void> {
    const minMembers = clampClusterMinMembers(data.minMembers ?? 2);
    const collection = this.collectionFor(data.lane);
    const scopeSeed = `${data.lane}|${collection}|${data.scopeKey}`;

    const edges = await this.links.listAllEdges(
      data.lane,
      collection,
      data.scopeKey,
    );
    const points: ScopePoint[] = await this.scrollPoints(
      data.lane,
      data.scopeKey,
    );
    if (points.length === 0) {
      this.logger.debug(MemoryClusterJobService.name, {
        msg: 'Memory cluster found no points',
        lane: data.lane,
        scopeKey: data.scopeKey,
      });
      return;
    }

    const detection = detectClusters({
      edges,
      points,
      minMembers,
      scopeSeed,
    });

    if (data.dryRun) {
      this.logger.info(MemoryClusterJobService.name, {
        msg: 'Memory cluster dry run',
        lane: data.lane,
        scopeKey: data.scopeKey,
        dryRun: true,
        clusters: detection.clusters.length,
        mainNodes: groupMainNodeLeaves(scopeSeed, data.lane, points).length,
        points: points.length,
      });
      return;
    }

    const pointById = new Map(points.map((point) => [point.id, point]));
    const existing = await this.clusters.listByScope(
      data.lane,
      collection,
      data.scopeKey,
    );
    // Fingerprint reuse is keyed by level too — a level-0 cluster (members =
    // point ids) and an upper synopsis cluster (members = cluster ids) must
    // never trade fingerprints.
    const existingByFingerprint = new Map(
      existing.map((cluster) => [
        `${cluster.level}|${cluster.fingerprint}`,
        cluster,
      ]),
    );

    // Level 0: clusters over the scope's points (members = point ids).
    const leafRows: MemoryClusterRow[] = [];
    let summarized = 0;
    for (const cluster of detection.clusters) {
      const prior = existingByFingerprint.get(`0|${cluster.fingerprint}`);
      if (prior) {
        leafRows.push({
          id: cluster.id,
          lane: data.lane,
          collection,
          scopeKey: data.scopeKey,
          fingerprint: cluster.fingerprint,
          title: prior.title,
          summary: prior.summary,
          memberCount: cluster.memberCount,
          memberIds: cluster.memberIds,
          level: 0,
        });
        continue;
      }
      const members = cluster.memberIds
        .map((id) => pointById.get(id))
        .filter((point): point is ClusterPoint => point !== undefined);
      const summary = await this.summarize(data.model, members);
      leafRows.push({
        id: cluster.id,
        lane: data.lane,
        collection,
        scopeKey: data.scopeKey,
        fingerprint: cluster.fingerprint,
        title: summary?.title ?? fallbackTitle(members),
        summary: summary?.summary ?? '',
        memberCount: cluster.memberCount,
        memberIds: cluster.memberIds,
        level: 0,
      });
      summarized++;
    }

    // Raptor: synopsis hierarchy above the leaf clusters (members = child
    // cluster ids). Off → leaf rows only, and every synopsis point of the
    // scope is purged below.
    const raptorEnabled = this.overrides.getRaptorEnabled();
    const upperRows = raptorEnabled
      ? await this.buildSynopsisLevels({
          lane: data.lane,
          collection,
          scopeKey: data.scopeKey,
          scopeSeed,
          model: data.model,
          minMembers,
          baseRows: leafRows,
          existingByFingerprint,
        })
      : [];
    const rows = [...leafRows, ...upperRows];

    await this.clusters.replaceScope(
      data.lane,
      collection,
      data.scopeKey,
      rows,
    );
    await this.setClusterIds(data.lane, detection.assignments);
    await this.syncSynopsisLifecycle(data.lane, data.scopeKey, rows);
    const mainNodeCount = await this.syncMainNodes({
      lane: data.lane,
      collection,
      scopeKey: data.scopeKey,
      model: data.model,
      points,
    });

    this.logger.info(MemoryClusterJobService.name, {
      msg: 'Memory cluster completed',
      lane: data.lane,
      scopeKey: data.scopeKey,
      clusters: rows.length,
      summarized,
      mainNodes: mainNodeCount.rows,
      mainNodesSummarized: mainNodeCount.summarized,
      points: points.length,
    });
  }

  /**
   * The Raptor recursion: embed each level's cluster synopses as points
   * (`title + summary`), link the pairs that clear the semantic threshold,
   * cluster them one level up, summarize, repeat — until fewer than two
   * clusters remain, no edges form, or the depth cap hits (default 3).
   *
   * Deterministic like the leaf pass: upper cluster ids hash scopeSeed+level
   * plus the sorted CHILD cluster ids, and unchanged fingerprints keep their
   * stored title/summary — an unchanged scope stays a zero-LLM re-run.
   */
  private async buildSynopsisLevels(
    params: BuildSynopsisLevelsParams,
  ): Promise<MemoryClusterRow[]> {
    const maxDepth = this.overrides.getRaptorMaxDepth();
    const rows: MemoryClusterRow[] = [];
    let lower = params.baseRows;
    for (let depth = 1; depth <= maxDepth; depth++) {
      if (lower.length < 2) break;
      const vectors = await this.syncLevelSynopses(
        params.lane,
        params.scopeKey,
        lower,
      );
      const synopsisPoints: ClusterPoint[] = lower.flatMap((row) => {
        const vector = vectors.get(row.id);
        return vector
          ? [
              {
                id: row.id,
                vector,
                text: synopsisText(row.title, row.summary),
                tags: [],
              },
            ]
          : [];
      });
      if (synopsisPoints.length < 2) break;
      const edges = buildPairwiseEdges(
        synopsisPoints,
        this.config.linkScoreThreshold,
      );
      const detection = detectClusters({
        edges,
        points: synopsisPoints,
        minMembers: params.minMembers,
        scopeSeed: `${params.scopeSeed}|L${depth}`,
        allowCategoryFallback: false,
      });
      if (detection.clusters.length === 0) break;

      const rowById = new Map(lower.map((row) => [row.id, row]));
      const levelRows: MemoryClusterRow[] = [];
      for (const cluster of detection.clusters) {
        levelRows.push(
          await this.buildUpperClusterRow({
            lane: params.lane,
            collection: params.collection,
            scopeKey: params.scopeKey,
            model: params.model,
            depth,
            cluster,
            members: cluster.memberIds
              .map((id) => rowById.get(id))
              .filter((row): row is MemoryClusterRow => row !== undefined),
            existingByFingerprint: params.existingByFingerprint,
          }),
        );
      }
      // Parent links point UP: each lower-level cluster gains this level's
      // cluster id as its parentId (children are already in `rows`/leafRows).
      for (const [childId, parentId] of detection.assignments) {
        const child = rowById.get(childId);
        if (child) child.parentId = parentId;
      }
      rows.push(...levelRows);
      lower = levelRows;
    }
    return rows;
  }

  /**
   * One upper-level cluster row: fingerprint-stable clusters keep their
   * stored title/summary; otherwise the LLM summarizes the member synopses
   * (cluster-of-summaries text) with the largest child's title as fallback.
   */
  private async buildUpperClusterRow(
    params: BuildUpperClusterRowParams,
  ): Promise<MemoryClusterRow> {
    const prior = existingFingerprintOf(
      params.existingByFingerprint,
      params.depth,
      params.cluster.fingerprint,
    );
    let title = prior?.title;
    let summary = prior?.summary;
    if (!prior) {
      const verdict = await this.summarize(
        params.model,
        params.members.map((member) => ({
          id: member.id,
          vector: [],
          text: synopsisText(member.title, member.summary),
          tags: [],
        })),
      );
      title = verdict?.title ?? fallbackTitleOfClusters(params.members);
      summary = verdict?.summary ?? '';
    }
    return {
      id: params.cluster.id,
      lane: params.lane,
      collection: params.collection,
      scopeKey: params.scopeKey,
      fingerprint: params.cluster.fingerprint,
      title: title ?? fallbackTitleOfClusters(params.members),
      summary: summary ?? '',
      memberCount: params.cluster.memberCount,
      memberIds: params.cluster.memberIds,
      level: params.depth,
    };
  }

  /**
   * The title-tier pass: refresh the scope's main nodes — one row per topic
   * blob (the constellation's leaf grouping), carrying an LLM summary of the
   * attached leafs. Same drift-aware contract as the clusters: a group whose
   * fingerprint (member ids + their current texts) is unchanged keeps its
   * stored summary; only changed groups hit the LLM, and the scope's rows
   * are replaced atomically so stale groups never linger. Single-leaf blobs
   * get no row: they render directly, and their summary would echo the one
   * chunk.
   */
  private async syncMainNodes(
    params: SyncMainNodesParams,
  ): Promise<MainNodeSyncResult> {
    const groups = groupMainNodeLeaves(
      `${params.lane}|${params.collection}|${params.scopeKey}`,
      params.lane,
      params.points,
    );
    const pointById = new Map(params.points.map((point) => [point.id, point]));
    const existing = await this.mainNodes.listByScope(
      params.lane,
      params.collection,
      params.scopeKey,
    );
    const existingByFingerprint = new Map(
      existing.map((node) => [`${node.groupKey}|${node.fingerprint}`, node]),
    );
    const rows: MemoryMainNodeRow[] = [];
    let summarized = 0;
    for (const group of groups) {
      const prior = existingByFingerprint.get(
        `${group.key}|${group.fingerprint}`,
      );
      if (prior) {
        rows.push({
          id: group.id,
          lane: params.lane,
          collection: params.collection,
          scopeKey: params.scopeKey,
          groupKey: group.key,
          fingerprint: group.fingerprint,
          title: prior.title,
          summary: prior.summary,
          memberCount: group.memberCount,
          memberIds: group.memberIds,
        });
        continue;
      }
      const members = group.memberIds
        .map((id) => pointById.get(id))
        .filter(
          (point): point is ScopePoint =>
            point !== undefined && point.text.trim().length > 0,
        );
      const verdict = await this.summarize(params.model, members);
      rows.push({
        id: group.id,
        lane: params.lane,
        collection: params.collection,
        scopeKey: params.scopeKey,
        groupKey: group.key,
        fingerprint: group.fingerprint,
        title: group.title,
        summary: verdict?.summary ?? '',
        memberCount: group.memberCount,
        memberIds: group.memberIds,
      });
      summarized++;
    }
    await this.mainNodes.replaceScope(
      params.lane,
      params.collection,
      params.scopeKey,
      rows,
    );
    return { rows: rows.length, summarized };
  }

  /**
   * Embed + upsert one level's synopses, reusing stored vectors for
   * fingerprint-stable clusters (identical cluster id ⇒ identical text ⇒
   * identical vector — the drift-aware contract). Returns row id → vector.
   */
  private async syncLevelSynopses(
    lane: MemoryClusterLane,
    scopeKey: string,
    rows: MemoryClusterRow[],
  ): Promise<Map<string, number[]>> {
    const level = rows[0]?.level ?? 0;
    const existing = await this.synopses.scrollSynopses(lane, scopeKey, level);
    const existingByClusterId = new Map(
      existing.map((point) => [point.clusterId, point]),
    );
    const missing = rows.filter((row) => !existingByClusterId.has(row.id));
    const vectors = missing.length
      ? await this.embeddingService.embed(
          missing.map((row) => synopsisText(row.title, row.summary)),
          'document',
        )
      : [];
    const vectorByRowId = new Map<string, number[]>();
    const points: SynopsisPoint[] = [];
    missing.forEach((row, index) => {
      const vector = vectors[index];
      if (!vector) return;
      vectorByRowId.set(row.id, vector);
      points.push({
        id: synopsisPointId(row.id),
        clusterId: row.id,
        scopeKey,
        level: row.level,
        title: row.title,
        summary: row.summary,
        memberCount: row.memberCount,
        vector,
      });
    });
    for (const row of rows) {
      const reused = existingByClusterId.get(row.id);
      if (reused) vectorByRowId.set(row.id, reused.vector);
    }
    await this.synopses.upsertSynopses(lane, points);
    return vectorByRowId;
  }

  /**
   * The synopsis lifecycle after replaceScope: leaf synopses exist even when
   * the recursion stopped at one level (they are the probe-visible layer),
   * and stale synopsis points whose cluster left the row set are deleted.
   * With Raptor off, the scope's synopsis layer is purged entirely.
   */
  private async syncSynopsisLifecycle(
    lane: MemoryClusterLane,
    scopeKey: string,
    rows: MemoryClusterRow[],
  ): Promise<void> {
    if (!this.overrides.getRaptorEnabled()) {
      await this.synopses.deleteSynopsesNotIn(lane, scopeKey, new Set());
      return;
    }
    const leafRows = rows.filter((row) => row.level === 0);
    await this.syncLevelSynopses(lane, scopeKey, leafRows);
    await this.synopses.deleteSynopsesNotIn(
      lane,
      scopeKey,
      new Set(rows.map((row) => row.id)),
    );
  }

  /** One LLM summary call; undefined when the answer is unusable. */
  private async summarize(
    model: string,
    members: ClusterPoint[],
  ): Promise<MemoryClusterSummary | undefined> {
    const capped = members.slice(0, CLUSTER_MEMBER_TEXT_LIMIT);
    const { text } = await this.aiSdkService.generateChat({
      model,
      messages: [
        { role: 'system', content: MEMORY_CLUSTER_INSTRUCTIONS },
        {
          role: 'user',
          content: buildClusterSummaryPrompt({
            category: modalCategory(members),
            members: capped.map((member) => ({ text: member.text })),
          }),
        },
      ],
      providerOptions: buildProviderOptions({
        think: false,
        keepAlive: this.ollamaConfigService.config.keepAlive,
      }),
      tools: {},
    });
    return parseMemoryClusterSummary(text);
  }

  private async scrollPoints(
    lane: MemoryClusterLane,
    scopeKey: string,
  ): Promise<ScopePoint[]> {
    if (lane === 'partition') {
      return this.memoryRepository.scrollScopePoints(
        scopeKey,
        this.config.constellationNodeLimit,
      );
    }
    return this.encyclopediaRepository.scrollScopePoints(
      this.config.constellationNodeLimit,
    );
  }

  private async setClusterIds(
    lane: MemoryClusterLane,
    assignments: Map<string, string>,
  ): Promise<void> {
    if (lane === 'partition') {
      await this.memoryRepository.setClusterIds(assignments);
    } else {
      await this.encyclopediaRepository.setClusterIds(assignments);
    }
  }

  private collectionFor(lane: MemoryClusterLane): string {
    return lane === 'partition'
      ? this.memoryRepository.collection
      : this.encyclopediaRepository.collection;
  }
}
