import { DynamicModule, Module } from '@nestjs/common';
import { BullMQModule } from '@triplef/bullmq';
import { BullMQLoggerModule } from '@triplef/bullmq-logger';

import { DeadLetterModule } from '../dead-letter/dead-letter.module.js';
import { EncyclopediaModule } from '../encyclopedia/encyclopedia.module.js';
import { MemoryCognitionModule } from '../memory-cognition/memory-cognition.module.js';
import { MemoryPartitionModule } from '../memory-partition/memory-partition.module.js';
import { MemoryTaxonomyModule } from '../memory-taxonomy/memory-taxonomy.module.js';
import { ResearchModule } from '../research/research.module.js';

import { QueueConfigService } from './configs/queue-config.service.js';
import { QueueLoggerConfigService } from './configs/queue-logger-config.service.js';
import { VECTORIZE_QUEUE } from './constants/queue.constants.js';
import { VectorizeProcessor } from './processors/vectorize.processor.js';

/**
 * App-side queue wiring: registers the shared `vectorize` queue and its
 * worker on the shared BullMQ connection. The connection module is global
 * (a shared connection, like a database pool) so queue injection tokens
 * resolve in every feature module; the processor's dependencies are made
 * visible by importing its feature modules into the queue module.
 */
@Module({})
export class QueueModule {
  private static readonly registration: DynamicModule = {
    module: QueueModule,
    exports: [QueueConfigService, QueueLoggerConfigService],
    imports: [
      BullMQLoggerModule.registerAsync({
        global: true,
        inject: [QueueLoggerConfigService],
        useFactory: async ({ config }: QueueLoggerConfigService) => config,
      }),
      BullMQModule.registerAsync({
        global: true,
        inject: [QueueConfigService],
        useFactory: async ({ config }: QueueConfigService) => config,
        processors: [VectorizeProcessor],
        queues: [VECTORIZE_QUEUE],
        imports: [
          DeadLetterModule.register(),
          MemoryTaxonomyModule.register(),
          MemoryCognitionModule.register(),
          MemoryPartitionModule.register(),
          EncyclopediaModule.register(),
          ResearchModule.register(),
        ],
      }),
    ],
    providers: [QueueConfigService, QueueLoggerConfigService],
  };

  /**
   * Shared registration object: this app uses Nest's default by-reference
   * dynamic-module ids, so one object per module class keeps multi-site
   * imports a single shared instance (static-module singleton semantics).
   */
  static register(): DynamicModule {
    return QueueModule.registration;
  }
}
