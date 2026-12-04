import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';

import type { MemoryTaxonomyLane } from '../../persistence/constants/memory-taxonomy.constant.js';
import { TAXONOMY_ROOT_PARENT } from '../../persistence/constants/memory-taxonomy.constant.js';
import { MemoryTaxonomyRepository } from '../../persistence/services/memory-taxonomy.repository.js';
import type { MemoryTaxonomyNodeRecord } from '../../persistence/services/memory-taxonomy.repository.types.js';
import { EmbeddingService } from '../../vector-database/services/embedding.service.js';
import { EncyclopediaRepository } from '../../vector-database/services/encyclopedia.repository.js';
import { MemoryRepository } from '../../vector-database/services/memory.repository.js';
import { TaxonomyVectorRepository } from '../../vector-database/services/taxonomy-vector.repository.js';
import { TAXONOMY_LANE_FIELDS } from '../constants/taxonomy-fields.constant.js';
import { normalizeTaxonomyIcon } from '../helpers/normalize-taxonomy-icon.helper.js';
import { normalizeTaxonomyLabel } from '../helpers/normalize-taxonomy-label.helper.js';

import type {
  EncyclopediaTaxonomyField,
  PartitionTaxonomyField,
  TaxonomyLeafCount,
  TaxonomyLeafView,
  TaxonomyNodeView,
} from './taxonomy.service.types.js';
import { TaxonomyMergeService } from './taxonomy-merge.service.js';

/** The leaf listing reads one scroll page. */
const TAXONOMY_LEAVES_LIMIT = 50;

/**
 * The taxonomy management surface: the dashboard's tree read and the user's
 * rename / merge / icon actions over the macro-taxonomy. The registry is the
 * AI's read-only pick-list; only these actions mutate labels after
 * persistence — every mutation propagates to the point payloads immediately
 * so the next probe/classify pass sees the updated taxonomy.
 */
@Injectable()
export class TaxonomyService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly taxonomy: MemoryTaxonomyRepository,
    private readonly taxonomyMerge: TaxonomyMergeService,
    private readonly taxonomyVectors: TaxonomyVectorRepository,
    private readonly embeddingService: EmbeddingService,
    private readonly memoryRepository: MemoryRepository,
    private readonly encyclopediaRepository: EncyclopediaRepository,
  ) {}

  /**
   * The scope's full taxonomy tree with per-node metadata: structural
   * topology (leaf/linked/child counts), maintenance stamps, the alias audit
   * trail. Flat list — the dashboard composes the tree from parentIds.
   */
  async listTree(
    lane: MemoryTaxonomyLane,
    scopeKey: string,
  ): Promise<TaxonomyNodeView[]> {
    const [nodes, aliases] = await Promise.all([
      this.taxonomy.listNodes(lane, scopeKey),
      this.taxonomy.listAliases(lane, scopeKey),
    ]);
    const aliasesByNode = new Map<string, TaxonomyNodeView['aliases']>();
    for (const alias of aliases) {
      const bucket = aliasesByNode.get(alias.nodeId) ?? [];
      bucket.push({
        alias: alias.alias,
        source: alias.source,
        score: alias.score ?? undefined,
        createdAt: alias.createdAt,
      });
      aliasesByNode.set(alias.nodeId, bucket);
    }
    const childCountById = new Map<string, number>();
    for (const node of nodes) {
      if (node.parentId === TAXONOMY_ROOT_PARENT) continue;
      childCountById.set(
        node.parentId,
        (childCountById.get(node.parentId) ?? 0) + 1,
      );
    }
    let leafCounts: Map<string, TaxonomyLeafCount>;
    try {
      leafCounts = await this.aggregateLeafCounts(lane, scopeKey, nodes);
    } catch (error) {
      this.logger.warn(TaxonomyService.name, {
        msg: 'Taxonomy aggregate counts failed; using per-label fallback',
        lane,
        scopeKey,
        err: error instanceof Error ? error : new Error(String(error)),
      });
      leafCounts = await this.fallbackLeafCounts(lane, scopeKey, nodes);
    }
    return nodes.map((node) => ({
      id: node.id,
      kind: node.kind,
      parentId: node.parentId,
      name: node.name,
      icon: node.icon,
      summary: node.summary,
      createdBy: node.createdBy,
      ...(leafCounts.get(node.id) ?? { leafCount: 0, linkedCount: 0 }),
      childCount: childCountById.get(node.id) ?? 0,
      aliases: aliasesByNode.get(node.id) ?? [],
      lastReflectedAt: node.lastReflectedAt,
      lastConsolidatedAt: node.lastConsolidatedAt,
      lastRelinkedAt: node.lastRelinkedAt,
      createdAt: node.createdAt,
      updatedAt: node.updatedAt,
    }));
  }

  /** Aggregate one scope's counts without two queries per registry row. */
  private async aggregateLeafCounts(
    lane: MemoryTaxonomyLane,
    scopeKey: string,
    nodes: MemoryTaxonomyNodeRecord[],
  ): Promise<Map<string, TaxonomyLeafCount>> {
    return lane === 'partition'
      ? this.partitionLeafCounts(scopeKey, nodes)
      : this.encyclopediaLeafCounts(nodes);
  }

  /** Exact filtered facets share one pair of requests per populated tier. */
  private async partitionLeafCounts(
    scopeKey: string,
    nodes: MemoryTaxonomyNodeRecord[],
  ): Promise<Map<string, TaxonomyLeafCount>> {
    const counts = new Map<string, TaxonomyLeafCount>();
    const fields = [
      ...new Set(
        nodes
          .map(
            (node) =>
              TAXONOMY_LANE_FIELDS.partition[node.kind] as
                PartitionTaxonomyField | undefined,
          )
          .filter((field): field is PartitionTaxonomyField => Boolean(field)),
      ),
    ];
    await Promise.all(
      fields.map(async (field) => {
        const [leaves, linked] = await Promise.all([
          this.memoryRepository.facetLabelCounts(scopeKey, field, {
            limit: Math.max(1000, nodes.length),
          }),
          this.memoryRepository.facetLabelCounts(scopeKey, field, {
            linkedOnly: true,
            limit: Math.max(1000, nodes.length),
          }),
        ]);
        const leafByName = new Map(
          leaves.map((entry) => [entry.value, entry.count]),
        );
        const linkedByName = new Map(
          linked.map((entry) => [entry.value, entry.count]),
        );
        for (const node of nodes) {
          if (TAXONOMY_LANE_FIELDS.partition[node.kind] !== field) continue;
          counts.set(node.id, {
            leafCount: leafByName.get(node.name) ?? 0,
            linkedCount: linkedByName.get(node.name) ?? 0,
          });
        }
      }),
    );
    return counts;
  }

  /** One metadata scan aggregates distinct source pages and any-linked leaves. */
  private async encyclopediaLeafCounts(
    nodes: MemoryTaxonomyNodeRecord[],
  ): Promise<Map<string, TaxonomyLeafCount>> {
    const chunks = await this.encyclopediaRepository.listTaxonomyChains();
    const byField = new Map<
      EncyclopediaTaxonomyField,
      Map<string, { leaves: Set<string>; linked: Set<string> }>
    >();
    for (const chunk of chunks) {
      for (const field of ['category', 'community', 'topic', 'node'] as const) {
        const label = chunk[field === 'topic' ? 'hub' : field];
        if (!label) continue;
        const byLabel = byField.get(field) ?? new Map();
        const aggregate = byLabel.get(label) ?? {
          leaves: new Set<string>(),
          linked: new Set<string>(),
        };
        const leafKey = chunk.url || chunk.id;
        aggregate.leaves.add(leafKey);
        if (chunk.isLinked) aggregate.linked.add(leafKey);
        byLabel.set(label, aggregate);
        byField.set(field, byLabel);
      }
    }
    return new Map(
      nodes.map((node) => {
        const field = TAXONOMY_LANE_FIELDS.encyclopedia[
          node.kind
        ] as EncyclopediaTaxonomyField;
        const aggregate = byField.get(field)?.get(node.name);
        return [
          node.id,
          {
            leafCount: aggregate?.leaves.size ?? 0,
            linkedCount: aggregate?.linked.size ?? 0,
          },
        ];
      }),
    );
  }

  /** Previous per-label behavior, retained as a failure fallback. */
  private async fallbackLeafCounts(
    lane: MemoryTaxonomyLane,
    scopeKey: string,
    nodes: MemoryTaxonomyNodeRecord[],
  ): Promise<Map<string, TaxonomyLeafCount>> {
    const entries = await Promise.all(
      nodes.map(async (node) => {
        const [leafCount, linkedCount] = await Promise.all([
          this.countLeaves(lane, scopeKey, node, false),
          this.countLeaves(lane, scopeKey, node, true),
        ]);
        return [node.id, { leafCount, linkedCount }] as const;
      }),
    );
    return new Map(entries);
  }

  /**
   * The leaves attached to one node's label (capped): partition rows are
   * fact texts, encyclopedia rows are chunk titles with their source hrefs.
   * An absent lane mapping (encyclopedia has no tag bag) returns empty.
   */
  async listLeaves(
    id: string,
    lane: MemoryTaxonomyLane,
    scopeKey: string,
  ): Promise<TaxonomyLeafView[]> {
    const node = await this.taxonomy.findNode(id);
    if (!node) throw new NotFoundException('Taxonomy node not found');
    const field = TAXONOMY_LANE_FIELDS[lane][node.kind];
    if (!field) return [];
    if (lane === 'encyclopedia') {
      const leaves = await this.groupEncyclopediaLeaves(
        field as 'category' | 'community' | 'topic' | 'node',
        node.name,
      );
      return leaves.slice(0, TAXONOMY_LEAVES_LIMIT);
    }
    const facts = await this.memoryRepository.listByLabel(
      scopeKey,
      field as 'category' | 'community' | 'subject' | 'node' | 'tags',
      node.name,
      TAXONOMY_LEAVES_LIMIT,
    );
    return facts.map((fact) => ({
      id: fact.id,
      text: fact.text,
      linked: fact.isLinked,
      stampedAt: fact.createdAt || undefined,
      memberIds: [fact.id],
    }));
  }

  /**
   * One leaf per source page: chunks of the same URL collapse into a single
   * entry (titled chunk wins for the label, any-linked for the link flag,
   * latest fetchedAt for the stamp), ordered by first appearance.
   */
  private async groupEncyclopediaLeaves(
    field: 'category' | 'community' | 'topic' | 'node',
    name: string,
  ): Promise<TaxonomyLeafView[]> {
    const chunks = await this.encyclopediaRepository.listAllChunksByLabel(
      field,
      name,
    );
    const groups = new Map<
      string,
      { leaf: TaxonomyLeafView; members: { id: string; chunkIndex?: number }[] }
    >();
    for (const chunk of chunks) {
      const key = chunk.url || chunk.id;
      const group = groups.get(key);
      if (!group) {
        groups.set(key, {
          leaf: {
            id: chunk.id,
            text: chunk.title ?? chunk.url,
            href: chunk.url || undefined,
            linked: chunk.isLinked,
            stampedAt: chunk.fetchedAt || undefined,
            memberIds: [],
          },
          members: [{ id: chunk.id, chunkIndex: chunk.chunkIndex }],
        });
        continue;
      }
      // Prefer a real title over the fallback URL label.
      if (group.leaf.text === group.leaf.href && chunk.title) {
        group.leaf.text = chunk.title;
      }
      group.leaf.linked = group.leaf.linked || chunk.isLinked;
      if (chunk.fetchedAt && chunk.fetchedAt > (group.leaf.stampedAt ?? '')) {
        group.leaf.stampedAt = chunk.fetchedAt;
      }
      group.members.push({ id: chunk.id, chunkIndex: chunk.chunkIndex });
    }
    for (const { leaf, members } of groups.values()) {
      // Chunk order (1..n first, snippets without an index last).
      leaf.memberIds = members
        .sort(
          (a, b) =>
            (a.chunkIndex ?? Number.MAX_SAFE_INTEGER) -
            (b.chunkIndex ?? Number.MAX_SAFE_INTEGER),
        )
        .map((member) => member.id);
    }
    return [...groups.values()].map(({ leaf }) => leaf);
  }

  /**
   * User rename: adopt the new canonical name, propagate it onto every point
   * payload, refresh the label vector, and keep the old name forever as a
   * 'user' alias (inside renameNode). 409 when the target name already
   * exists under the same parent — that case is a merge, not a rename.
   */
  async renameNode(
    id: string,
    name: string,
  ): Promise<MemoryTaxonomyNodeRecord> {
    const node = await this.taxonomy.findNode(id);
    if (!node) throw new NotFoundException('Taxonomy node not found');
    const normalized = normalizeTaxonomyLabel(node.kind, name);
    if (!normalized) {
      throw new BadRequestException(
        `The name does not survive ${node.kind} normalization (empty or too long)`,
      );
    }
    if (normalized === node.normalizedName && node.name === normalized) {
      return node;
    }
    const nodes = await this.taxonomy.listNodes(node.lane, node.scopeKey);
    const collision = nodes.find(
      (other) =>
        other.id !== node.id &&
        other.kind === node.kind &&
        other.parentId === node.parentId &&
        other.normalizedName === normalized,
    );
    if (collision) {
      throw new ConflictException(
        `"${normalized}" already exists as a ${node.kind} under the same parent — merge the two labels instead`,
      );
    }

    const renamed = await this.taxonomy.renameNode(id, normalized, normalized);
    if (!renamed) throw new NotFoundException('Taxonomy node not found');
    await this.propagateRename(node, normalized);
    return renamed;
  }

  /**
   * User merge: `id` folds into `into`. The user names the winner — counts
   * do not decide here (unlike the reconciliation sweep). Propagates the
   * winner's label onto every leaf payload, then folds the node (aliases
   * move, children re-parent, name-colliding children exact-collapse).
   */
  async mergeNode(id: string, intoId: string): Promise<void> {
    if (id === intoId) {
      throw new BadRequestException('A node cannot merge into itself');
    }
    const [node, target] = await Promise.all([
      this.taxonomy.findNode(id),
      this.taxonomy.findNode(intoId),
    ]);
    if (!node || !target) {
      throw new NotFoundException('Taxonomy node not found');
    }
    if (
      node.lane !== target.lane ||
      node.scopeKey !== target.scopeKey ||
      node.kind !== target.kind
    ) {
      throw new BadRequestException(
        'Merges only work within one scope and tier',
      );
    }
    await this.taxonomyMerge.mergeLabels({
      lane: node.lane,
      scopeKey: node.scopeKey,
      winner: target,
      loser: node,
      source: 'user',
    });
  }

  /** User icon override — allowlisted names only; null clears the icon. */
  async setIcon(id: string, icon: string | null): Promise<void> {
    const node = await this.taxonomy.findNode(id);
    if (!node) throw new NotFoundException('Taxonomy node not found');
    if (icon === null) {
      await this.taxonomy.setIcon(id, null);
      return;
    }
    const normalized = normalizeTaxonomyIcon(icon);
    if (!normalized) {
      throw new BadRequestException(
        'Unknown icon name — pick from the curated taxonomy icon set',
      );
    }
    await this.taxonomy.setIcon(id, normalized);
  }

  /** Leaf counts of one node's label (optionally only linked leaves). */
  private async countLeaves(
    lane: MemoryTaxonomyLane,
    scopeKey: string,
    node: MemoryTaxonomyNodeRecord,
    linkedOnly: boolean,
  ): Promise<number> {
    const field = TAXONOMY_LANE_FIELDS[lane][node.kind];
    if (!field) return 0;
    try {
      if (lane === 'encyclopedia') {
        const leaves = await this.groupEncyclopediaLeaves(
          field as 'category' | 'community' | 'topic' | 'node',
          node.name,
        );
        return linkedOnly
          ? leaves.filter((leaf) => leaf.linked).length
          : leaves.length;
      }
      return await this.memoryRepository.countByLabel(
        scopeKey,
        field as 'category' | 'community' | 'subject' | 'node' | 'tags',
        node.name,
        { linkedOnly },
      );
    } catch (error) {
      this.logger.warn(TaxonomyService.name, {
        msg: 'Taxonomy leaf count failed',
        lane,
        scopeKey,
        kind: node.kind,
        name: node.name,
        err: error instanceof Error ? error : new Error(String(error)),
      });
      return 0;
    }
  }

  /**
   * Rename side effects: payload rewrite onto every leaf, then the label
   * vector refresh (the embedded text changed) — best-effort, the registry
   * row already carries the truth.
   */
  private async propagateRename(
    node: MemoryTaxonomyNodeRecord,
    normalized: string,
  ): Promise<void> {
    await this.taxonomyMerge.renameLabel({
      lane: node.lane,
      scopeKey: node.scopeKey,
      kind: node.kind,
      from: node.name,
      to: normalized,
    });
    try {
      const [vector] = await this.embeddingService.embed(
        [normalized],
        'document',
      );
      if (vector) {
        await this.taxonomyVectors.upsertLabelPoints([
          {
            id: node.id,
            vector,
            lane: node.lane,
            scopeKey: node.scopeKey,
            kind: node.kind,
            parentId: node.parentId,
            normalizedName: normalized,
          },
        ]);
      }
    } catch (error) {
      this.logger.warn(TaxonomyService.name, {
        msg: 'Taxonomy label re-embed after rename skipped',
        id: node.id,
        name: normalized,
        err: error instanceof Error ? error : new Error(String(error)),
      });
    }
  }
}
