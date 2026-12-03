import { DynamicModule, Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';

import { EncyclopediaModule } from '../encyclopedia/encyclopedia.module.js';
import { OllamaModule } from '../ollama/ollama.module.js';
import { PersistenceModule } from '../persistence/persistence.module.js';
import { ResearchModule } from '../research/research.module.js';

import { VECTOR_DATABASE_CONFIG } from './constants/vector-database.constants.js';
import { MemoryOverridesController } from './controllers/memory-overrides.controller.js';
import { MemoryStatusController } from './controllers/status.controller.js';
import type { VectorDatabaseModuleProps } from './models/vector-database-module.model.js';
import { EmbeddingService } from './services/embedding.service.js';
import { EncyclopediaRepository } from './services/encyclopedia.repository.js';
import { MemoryRepository } from './services/memory.repository.js';
import { MemoryEnqueueService } from './services/memory-enqueue.service.js';
import { MemoryOverridesService } from './services/memory-overrides.service.js';
import { QdrantClientService } from './services/qdrant-client.service.js';
import { SynopsisRepository } from './services/synopsis.repository.js';
import { TaxonomyVectorRepository } from './services/taxonomy-vector.repository.js';
import { VectorDatabaseHealthIndicator } from './services/vector-database-health-indicator.service.js';

/**
 * Vector-database storage infrastructure, currently implemented by Qdrant:
 * the client connection, embedding client, collection repositories, and
 * cross-lane enqueue/overrides services. The memory lanes (partition,
 * cognition, taxonomy, encyclopedia) own their domain services, controllers,
 * and jobs in their own feature modules.
 *
 * Import edges: persistence (shared PostgreSQL tables) and encyclopedia — the
 * encyclopedia repository needs `ENCYCLOPEDIA_CONFIG`, and the lane modules
 * consume this module's exports through the global scope (no reverse edge).
 */
@Module({})
export class VectorDatabaseModule {
  static registerAsync(options: VectorDatabaseModuleProps): DynamicModule {
    return {
      module: VectorDatabaseModule,
      global: options.global,
      controllers: [MemoryStatusController, MemoryOverridesController],
      providers: [
        {
          provide: VECTOR_DATABASE_CONFIG,
          inject: options.inject,
          useFactory: options.useFactory,
        },
        QdrantClientService,
        MemoryRepository,
        EncyclopediaRepository,
        SynopsisRepository,
        EmbeddingService,
        TaxonomyVectorRepository,
        MemoryOverridesService,
        MemoryEnqueueService,
        VectorDatabaseHealthIndicator,
      ],
      exports: [
        VECTOR_DATABASE_CONFIG,
        QdrantClientService,
        MemoryRepository,
        EncyclopediaRepository,
        SynopsisRepository,
        EmbeddingService,
        TaxonomyVectorRepository,
        MemoryOverridesService,
        MemoryEnqueueService,
        VectorDatabaseHealthIndicator,
      ],
      imports: [
        TerminusModule.forRoot({ errorLogStyle: 'pretty' }),
        PersistenceModule.register(),
        EncyclopediaModule.register(),
        OllamaModule.register(),
        ResearchModule.register(),
        ...(options.imports ?? []),
      ],
    };
  }
}
