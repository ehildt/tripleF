import { Inject, Injectable } from '@nestjs/common';
import { HealthIndicatorService } from '@nestjs/terminus';

import { VECTOR_DATABASE_CONFIG } from '../constants/vector-database.constants.js';
import type { VectorDatabaseConfig } from '../models/vector-database-config.model.js';

import { EmbeddingService } from './embedding.service.js';
import { QdrantClientService } from './qdrant-client.service.js';

@Injectable()
export class VectorDatabaseHealthIndicator {
  constructor(
    private readonly healthIndicatorService: HealthIndicatorService,
    private readonly qdrantClientService: QdrantClientService,
    private readonly embeddingService: EmbeddingService,
    @Inject(VECTOR_DATABASE_CONFIG)
    private readonly config: VectorDatabaseConfig,
  ) {}

  async check(key: string) {
    const indicator = this.healthIndicatorService.check(key);
    try {
      await this.qdrantClientService.ping();
      // When the feature is enabled, the embedding model must also be pulled —
      // a missing model is the most common memory failure and silently
      // degrades every write/read otherwise.
      if (
        this.config.enabled &&
        !(await this.embeddingService.isModelReady())
      ) {
        return indicator.down({
          message: `Embedding model "${this.config.embedModel}" not pulled on Ollama`,
        });
      }
      return indicator.up();
    } catch (error) {
      return indicator.down({ message: String(error) });
    }
  }
}
