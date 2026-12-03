import { DynamicModule, Module } from '@nestjs/common';
import { BullMQModule } from '@triplef/bullmq';
import { BullMQLoggerModule } from '@triplef/bullmq-logger';

import { DeadLetterModule } from '../dead-letter/dead-letter.module.js';
import { HarnessModule } from '../harness/harness.module.js';
import { HarnessProcessor } from '../harness/processors/harness.processor.js';

import { QueueConfigService } from './configs/queue-config.service.js';
import { QueueLoggerConfigService } from './configs/queue-logger-config.service.js';
import { HARNESS_QUEUE, VECTORIZE_QUEUE } from './constants/queue.constants.js';
import { QueueController } from './controllers/queue.controller.js';

/**
 * App-side queue wiring: registers the harness/vectorize queues and the
 * harness worker on the shared BullMQ connection. The connection module is
 * global (a shared connection, like a database pool) so queue injection
 * tokens resolve in every feature module; the processor's dependencies are
 * made visible by importing its feature modules into the queue module.
 * Also hosts the queue introspection endpoints consumed by the dashboard.
 */
@Module({})
export class QueueModule {
  private static readonly registration: DynamicModule = {
    module: QueueModule,
    controllers: [QueueController],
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
        processors: [HarnessProcessor],
        queues: [HARNESS_QUEUE, VECTORIZE_QUEUE],
        imports: [HarnessModule.register(), DeadLetterModule.register()],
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
