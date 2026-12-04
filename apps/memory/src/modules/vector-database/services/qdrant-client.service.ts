import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { QdrantClient } from '@qdrant/js-client-rest';
import { CoreLoggerService } from '@triplef/core-logger';

import {
  DENSE_VECTOR,
  SPARSE_VECTOR,
  VECTOR_DATABASE_CONFIG,
} from '../constants/vector-database.constants.js';
import { buildCollectionName } from '../helpers/collection-name.helper.js';
import type { CollectionVectorLayout } from '../models/collection-vector-layout.model.js';
import {
  LEGACY_VECTOR_LAYOUT,
  MODERN_VECTOR_LAYOUT,
} from '../models/collection-vector-layout.model.js';
import type { VectorDatabaseConfig } from '../models/vector-database-config.model.js';

import { extractVectorSize } from './helpers/extract-vector-size.helper.js';
import { EmbeddingService } from './embedding.service.js';

/**
 * Thin owner of the Qdrant REST client instance and its one-time bootstrap.
 *
 * The collection is namespaced by the embedding model (`{base}_{model}`, see
 * `buildCollectionName`), because each embedding model owns a different vector
 * space — switching models must create a fresh collection, never mix spaces.
 * Its vector size is probed from the live model at bootstrap (one embed call)
 * instead of trusting a hardcoded dimension; when the probe fails the
 * configured size is the fallback.
 *
 * Bootstrap (gated on `MEMORY_ENABLED`): creates the collection if missing and
 * ensures the payload keyword indexes — including the space identity keys
 * (`memory_partition`, `memory_cognition`) with `is_tenant: true`, Qdrant's
 * multitenancy-by-payload pattern that co-locates one space's
 * vectors for sequential reads. Indexes must exist before any data is
 * ingested, so they are created here at module init, never lazily on write.
 *
 * A failed bootstrap (Qdrant not running, wrong URL, …) is logged and
 * swallowed: the memory feature degrades to empty reads/writes and the health
 * indicator reports the outage — the harness itself never breaks.
 */
@Injectable()
export class QdrantClientService implements OnModuleInit {
  private client: QdrantClient | null = null;
  /** Live collection vector schemas (named+sparse hybrid vs legacy unnamed). */
  private readonly vectorLayouts = new Map<string, CollectionVectorLayout>();

  constructor(
    private readonly logger: CoreLoggerService,
    @Inject(VECTOR_DATABASE_CONFIG)
    private readonly config: VectorDatabaseConfig,
    private readonly embeddingService: EmbeddingService,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.config.enabled) {
      this.logger.info(QdrantClientService.name, {
        msg: 'Memory feature disabled — skipping Qdrant bootstrap',
      });
      return;
    }
    try {
      let modelDims: number | undefined;
      try {
        modelDims = await this.embeddingService.embedDimension();
      } catch (error) {
        this.logger.warn(QdrantClientService.name, {
          msg: 'Embedding model not reachable at boot; using configured vector size',
          err: error instanceof Error ? error : new Error(String(error)),
          model: this.config.embedModel,
          vectorSize: this.config.vectorSize,
        });
      }
      await this.ensureCollection(modelDims);
      await this.ensurePayloadIndexes();
      await this.verifyCollectionDims(modelDims);
      await this.ensureEncyclopediaCollection(modelDims);
      await this.ensureEncyclopediaPayloadIndexes();
      await this.ensureSynopsisCollections(modelDims);
      await this.ensureSynopsisPayloadIndexes();
      await this.ensureTaxonomyCollection(modelDims);
      await this.ensureTaxonomyPayloadIndexes();
    } catch (error) {
      this.logger.warn(QdrantClientService.name, {
        msg: 'Qdrant bootstrap failed — memory reads/writes will be unavailable',
        err: error instanceof Error ? error : new Error(String(error)),
      });
    }
  }

  /** Resolved collection name (model-namespaced); every layer uses this. */
  get collection(): string {
    return buildCollectionName(this.config.collection, this.config.embedModel);
  }

  /** Resolved encyclopedia collection name (model-namespaced, global scope). */
  get encyclopediaCollection(): string {
    return buildCollectionName(
      this.config.encyclopediaCollection,
      this.config.embedModel,
    );
  }

  /**
   * Resolved partition synopsis collection name (model-namespaced) — the
   * Raptor layer: one embedded point per cluster synopsis. Physically
   * separate from the lane collections so synthesized summaries can never
   * surface as user facts on the fact-recall path.
   */
  get partitionSynopsisCollection(): string {
    return buildCollectionName(
      `${this.config.collection}-synopsis`,
      this.config.embedModel,
    );
  }

  /** Resolved encyclopedia synopsis collection name (model-namespaced). */
  get encyclopediaSynopsisCollection(): string {
    return buildCollectionName(
      `${this.config.encyclopediaCollection}-synopsis`,
      this.config.embedModel,
    );
  }

  /**
   * Resolved taxonomy label collection name (model-namespaced) — one point
   * per `memory_taxonomy_node` id holding its label embedding for semantic
   * probing. The Postgres registry owns the labels/hierarchy and survives
   * embed-model switches; these vectors are re-minted lazily against a fresh
   * collection.
   */
  get taxonomyCollection(): string {
    return buildCollectionName(
      `${this.config.collection}-taxonomy`,
      this.config.embedModel,
    );
  }

  /** Lazily-created singleton client; the config is cached, so is the client. */
  getClient(): QdrantClient {
    if (!this.client) {
      const { url, apiKey } = this.config;
      this.client = new QdrantClient({ url, apiKey });
    }
    return this.client;
  }

  /**
   * The live collection's vector schema (cached) — the repositories shape
   * their query/upsert payloads from it. A legacy collection (single unnamed
   * dense vector) logs one loud warning and runs in legacy dense mode until
   * it is dropped/recreated; a missing collection reports the modern layout
   * (it is created hybrid).
   */
  async vectorLayout(collection: string): Promise<CollectionVectorLayout> {
    const cached = this.vectorLayouts.get(collection);
    if (cached) return cached;
    const { exists } = await this.getClient().collectionExists(collection);
    if (!exists) {
      this.vectorLayouts.set(collection, MODERN_VECTOR_LAYOUT);
      return MODERN_VECTOR_LAYOUT;
    }
    const info = await this.getClient().getCollection(collection);
    const vectors = info.config.params.vectors;
    // Legacy era: the vectors params are a bare `{ size, distance }` object;
    // the hybrid era's named schema is a params map keyed by vector name.
    const legacy =
      vectors !== null && typeof vectors === 'object' && 'size' in vectors;
    const layout = legacy
      ? LEGACY_VECTOR_LAYOUT
      : {
          named: true,
          sparse:
            info.config.params.sparse_vectors?.[SPARSE_VECTOR] !== undefined,
        };
    if (!layout.sparse) {
      this.logger.warn(QdrantClientService.name, {
        msg: 'Qdrant collection predates hybrid search; running in legacy dense-only mode. Drop the collection to enable hybrid retrieval.',
        collection,
      });
    }
    this.vectorLayouts.set(collection, layout);
    return layout;
  }

  /**
   * Create the collection if missing (Cosine distance; vectors auto-normalize
   * on upload). The size comes from the model's real dims when known, else the
   * configured fallback. Hybrid-era schema: named `dense` vector plus a
   * `sparse` vector (client TF + server-side IDF) for hybrid retrieval.
   */
  async ensureCollection(modelDims?: number): Promise<void> {
    const client = this.getClient();
    const { exists } = await client.collectionExists(this.collection);
    if (exists) return;
    const size = modelDims ?? this.config.vectorSize;
    await client.createCollection(this.collection, {
      vectors: { [DENSE_VECTOR]: { size, distance: 'Cosine' } },
      sparse_vectors: { [SPARSE_VECTOR]: { modifier: 'idf' } },
    });
    this.logger.info(QdrantClientService.name, {
      msg: 'Created Qdrant collection',
      collection: this.collection,
      vectorSize: size,
      distance: 'Cosine',
      hybrid: true,
    });
  }

  /**
   * Warn loudly when the live collection's dimensionality disagrees with the
   * configured model's — a sign of a model/dims mismatch that would make every
   * upsert fail or produce corrupt similarity.
   */
  async verifyCollectionDims(modelDims?: number): Promise<void> {
    if (!modelDims) return;
    const stored = await this.getCollectionVectorSize();
    if (stored === undefined) return;
    if (stored !== modelDims) {
      this.logger.error(QdrantClientService.name, {
        msg: 'Qdrant collection dimensions disagree with the embedding model; upserts will fail. Recreate the collection for this model.',
        collection: this.collection,
        storedVectorSize: stored,
        model: this.config.embedModel,
        modelVectorSize: modelDims,
      });
    }
  }

  /** Keyword indexes on every filtered payload field; the space keys use Qdrant's multitenancy marker. */
  async ensurePayloadIndexes(): Promise<void> {
    const client = this.getClient();
    const info = await client.getCollection(this.collection);
    const existing = new Set(Object.keys(info.payload_schema ?? {}));
    const indexes = [
      // memory_partition / memory_cognition are the identity keys — one point
      // belongs to exactly one space: the user's fact partition (session-
      // derived by default, or the user-set partition id from settings) or the
      // AI's cognition space for that user. `is_tenant` co-locates a space's
      // vectors for sequential reads (Qdrant multitenancy-by-payload).
      {
        field_name: 'memory_partition',
        field_schema: { type: 'keyword', is_tenant: true },
      },
      {
        field_name: 'memory_cognition',
        field_schema: { type: 'keyword', is_tenant: true },
      },
      { field_name: 'session_id', field_schema: 'keyword' },
      { field_name: 'role', field_schema: 'keyword' },
      { field_name: 'conversation_id', field_schema: 'keyword' },
      { field_name: 'request_id', field_schema: 'keyword' },
      // tags is an open LLM-written keyword bag — keyword schema indexes each
      // array element so `match: { any: [...] }` filters are fast.
      { field_name: 'tags', field_schema: 'keyword' },
      // category is the broad family label — keyword index powers the facet
      // inventory (relink job) and category-scoped filters.
      { field_name: 'category', field_schema: 'keyword' },
      // community is the plural sub-family tier one level below category —
      // keyword index powers community-scoped filters (taxonomy routing).
      { field_name: 'community', field_schema: 'keyword' },
      // subject/node are the hub/aspect tiers — indexes power parent-local
      // taxonomy counts and filtered recall without full collection scans.
      { field_name: 'subject', field_schema: 'keyword' },
      { field_name: 'node', field_schema: 'keyword' },
      // Full-text schema on text enables RAG-style containment filters
      // (`match: { text: ... }`) over the record content.
      { field_name: 'text', field_schema: 'text' },
      // Datetime schema on created_at powers the episode probe's recency
      // blend (formula query with exp_decay on the payload timestamp).
      { field_name: 'created_at', field_schema: 'datetime' },
      // Retrieval heat participates in cognition formula rescoring.
      { field_name: 'heat_amount', field_schema: 'float' },
      // Lifecycle flags — bool indexes power the strict/recommended view
      // filters and the Phase 2 recall formula boosts over these payloads.
      { field_name: 'is_consolidated', field_schema: 'bool' },
      { field_name: 'is_reflected', field_schema: 'bool' },
      { field_name: 'is_friction', field_schema: 'bool' },
      { field_name: 'superseded', field_schema: 'bool' },
      { field_name: 'superseded_by', field_schema: 'keyword' },
    ] as const;
    for (const index of indexes) {
      if (existing.has(index.field_name)) continue;
      await client.createPayloadIndex(this.collection, {
        field_name: index.field_name,
        field_schema: index.field_schema,
        wait: true,
      });
      this.logger.info(QdrantClientService.name, {
        msg: 'Created Qdrant payload index',
        fieldName: index.field_name,
        collection: this.collection,
      });
    }
  }

  /** Reachability probe for the health indicator. */
  async ping(): Promise<void> {
    await this.getClient().getCollections();
  }

  /** True when the configured collection exists in Qdrant. */
  async hasCollection(): Promise<boolean> {
    const { exists } = await this.getClient().collectionExists(this.collection);
    return exists;
  }

  /** True when the encyclopedia collection exists in Qdrant. */
  async hasEncyclopediaCollection(): Promise<boolean> {
    const { exists } = await this.getClient().collectionExists(
      this.encyclopediaCollection,
    );
    return exists;
  }

  /** True when the given lane's synopsis collection exists in Qdrant. */
  async hasSynopsisCollection(
    lane: 'partition' | 'encyclopedia',
  ): Promise<boolean> {
    const name =
      lane === 'partition'
        ? this.partitionSynopsisCollection
        : this.encyclopediaSynopsisCollection;
    const { exists } = await this.getClient().collectionExists(name);
    return exists;
  }

  /**
   * Create both synopsis collections if missing (Cosine, same model dims as
   * the lane collections) — one embedded point per cluster synopsis,
   * one collection per lane.
   */
  async ensureSynopsisCollections(modelDims?: number): Promise<void> {
    const client = this.getClient();
    const size = modelDims ?? this.config.vectorSize;
    for (const name of [
      this.partitionSynopsisCollection,
      this.encyclopediaSynopsisCollection,
    ]) {
      const { exists } = await client.collectionExists(name);
      if (exists) continue;
      await client.createCollection(name, {
        vectors: { size, distance: 'Cosine' },
      });
      this.logger.info(QdrantClientService.name, {
        msg: 'Created Qdrant synopsis collection',
        collection: name,
        vectorSize: size,
        distance: 'Cosine',
      });
    }
  }

  /**
   * Keyword/integer indexes on the synopsis payload: `summarizes_cluster_id`
   * (cleanup + drill lookup), `scope_key` (the lane scope filter, tenant
   * marker co-locates one scope's synopses), `level` (hierarchy depth).
   */
  async ensureSynopsisPayloadIndexes(): Promise<void> {
    const client = this.getClient();
    const indexes = [
      { field_name: 'summarizes_cluster_id', field_schema: 'keyword' },
      {
        field_name: 'scope_key',
        field_schema: { type: 'keyword', is_tenant: true },
      },
      { field_name: 'level', field_schema: 'integer' },
    ] as const;
    for (const name of [
      this.partitionSynopsisCollection,
      this.encyclopediaSynopsisCollection,
    ]) {
      const info = await client.getCollection(name);
      const existing = new Set(Object.keys(info.payload_schema ?? {}));
      for (const index of indexes) {
        if (existing.has(index.field_name)) continue;
        await client.createPayloadIndex(name, {
          field_name: index.field_name,
          field_schema: index.field_schema,
          wait: true,
        });
        this.logger.info(QdrantClientService.name, {
          msg: 'Created Qdrant synopsis payload index',
          fieldName: index.field_name,
          collection: name,
        });
      }
    }
  }

  /**
   * Create the encyclopedia collection if missing (Cosine, same model dims as the
   * episodic collection). Chunk-granularity points: one point per passage.
   * Hybrid-era schema: named `dense` + `sparse` (TF + server-side IDF).
   */
  async ensureEncyclopediaCollection(modelDims?: number): Promise<void> {
    const client = this.getClient();
    const { exists } = await client.collectionExists(
      this.encyclopediaCollection,
    );
    if (exists) return;
    const size = modelDims ?? this.config.vectorSize;
    await client.createCollection(this.encyclopediaCollection, {
      vectors: { [DENSE_VECTOR]: { size, distance: 'Cosine' } },
      sparse_vectors: { [SPARSE_VECTOR]: { modifier: 'idf' } },
    });
    this.logger.info(QdrantClientService.name, {
      msg: 'Created Qdrant encyclopedia collection',
      collection: this.encyclopediaCollection,
      vectorSize: size,
      distance: 'Cosine',
      hybrid: true,
    });
  }

  /**
   * Keyword/datetime/integer indexes on the encyclopedia payload: `url` (lookup +
   * supersede), `fetched_at` (datetime, future eviction/debug), `partition_scope`
   * (future tenant filter), `chunk_index` (integer, neighbor-expansion range
   * scrolls).
   */
  async ensureEncyclopediaPayloadIndexes(): Promise<void> {
    const client = this.getClient();
    const info = await client.getCollection(this.encyclopediaCollection);
    const existing = new Set(Object.keys(info.payload_schema ?? {}));
    const indexes = [
      { field_name: 'url', field_schema: 'keyword' },
      { field_name: 'fetched_at', field_schema: 'datetime' },
      { field_name: 'partition_scope', field_schema: 'keyword' },
      { field_name: 'chunk_index', field_schema: 'integer' },
      // category/topic are the classification labels — keyword indexes power
      // the classify job's reuse-first facet vocabulary and topic filters.
      { field_name: 'category', field_schema: 'keyword' },
      { field_name: 'topic', field_schema: 'keyword' },
      // community is the plural sub-family tier between category and topic.
      { field_name: 'community', field_schema: 'keyword' },
      // node is the singular aspect tier below the topic hub.
      { field_name: 'node', field_schema: 'keyword' },
      // Lifecycle flags — bool indexes power the strict/recommended view
      // filters and the Phase 2 recall formula boosts over these payloads.
      { field_name: 'is_consolidated', field_schema: 'bool' },
      { field_name: 'is_reflected', field_schema: 'bool' },
      { field_name: 'is_friction', field_schema: 'bool' },
      { field_name: 'superseded', field_schema: 'bool' },
      { field_name: 'superseded_by', field_schema: 'keyword' },
    ] as const;
    for (const index of indexes) {
      if (existing.has(index.field_name)) continue;
      await client.createPayloadIndex(this.encyclopediaCollection, {
        field_name: index.field_name,
        field_schema: index.field_schema,
        wait: true,
      });
      this.logger.info(QdrantClientService.name, {
        msg: 'Created Qdrant encyclopedia payload index',
        fieldName: index.field_name,
        collection: this.encyclopediaCollection,
      });
    }
  }

  /**
   * Create the taxonomy label collection if missing (Cosine, same model dims
   * as the lane collections): one embedded point per taxonomy node, id = the
   * node's Postgres id.
   */
  async ensureTaxonomyCollection(modelDims?: number): Promise<void> {
    const client = this.getClient();
    const { exists } = await client.collectionExists(this.taxonomyCollection);
    if (exists) return;
    const size = modelDims ?? this.config.vectorSize;
    await client.createCollection(this.taxonomyCollection, {
      vectors: { size, distance: 'Cosine' },
    });
    this.logger.info(QdrantClientService.name, {
      msg: 'Created Qdrant taxonomy collection',
      collection: this.taxonomyCollection,
      vectorSize: size,
      distance: 'Cosine',
    });
  }

  /**
   * Keyword indexes on the taxonomy label payload: `lane` + `scope_key` (the
   * registry scope; tenant marker co-locates one scope's labels), `kind` (the
   * tier filter), `parent_id` (the probe's top-down lock-in constraint), and
   * `normalized_name` (exact-lookup backstop).
   */
  async ensureTaxonomyPayloadIndexes(): Promise<void> {
    const client = this.getClient();
    const info = await client.getCollection(this.taxonomyCollection);
    const existing = new Set(Object.keys(info.payload_schema ?? {}));
    const indexes = [
      { field_name: 'lane', field_schema: 'keyword' },
      {
        field_name: 'scope_key',
        field_schema: { type: 'keyword', is_tenant: true },
      },
      { field_name: 'kind', field_schema: 'keyword' },
      { field_name: 'parent_id', field_schema: 'keyword' },
      { field_name: 'normalized_name', field_schema: 'keyword' },
    ] as const;
    for (const index of indexes) {
      if (existing.has(index.field_name)) continue;
      await client.createPayloadIndex(this.taxonomyCollection, {
        field_name: index.field_name,
        field_schema: index.field_schema,
        wait: true,
      });
      this.logger.info(QdrantClientService.name, {
        msg: 'Created Qdrant taxonomy payload index',
        fieldName: index.field_name,
        collection: this.taxonomyCollection,
      });
    }
  }

  /** Actual vector size stored by the collection, when it exists. */
  private async getCollectionVectorSize(): Promise<number | undefined> {
    const info = await this.getClient().getCollection(this.collection);
    return extractVectorSize(info.config.params.vectors);
  }

  /**
   * Collection status for the settings surface. When the feature is disabled
   * the report is returned without touching Qdrant (exists=false).
   */
  async getStatus(): Promise<{
    enabled: boolean;
    collection: string;
    resolvedCollection: string;
    embedModel: string;
    embedModelAvailable?: boolean;
    vectorSize: number;
    collectionVectorSize?: number;
    exists: boolean;
    pointsCount: number;
    indexes: string[];
  }> {
    const { enabled, collection, embedModel, vectorSize } = this.config;
    if (!enabled) {
      return {
        enabled,
        collection,
        resolvedCollection: this.collection,
        embedModel,
        vectorSize,
        exists: false,
        pointsCount: 0,
        indexes: [],
      };
    }
    const embedModelAvailable = await this.embeddingService.isModelReady();
    const client = this.getClient();
    const { exists } = await client.collectionExists(this.collection);
    if (!exists) {
      return {
        enabled,
        collection,
        resolvedCollection: this.collection,
        embedModel,
        embedModelAvailable,
        vectorSize,
        exists: false,
        pointsCount: 0,
        indexes: [],
      };
    }
    const info = await client.getCollection(this.collection);
    return {
      enabled,
      collection,
      resolvedCollection: this.collection,
      embedModel,
      embedModelAvailable,
      vectorSize,
      collectionVectorSize: extractVectorSize(info.config.params.vectors),
      exists: true,
      pointsCount: info.points_count ?? 0,
      indexes: Object.keys(info.payload_schema ?? {}),
    };
  }
}
