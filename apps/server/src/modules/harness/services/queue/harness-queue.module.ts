import { DynamicModule, Module } from '@nestjs/common';

import { ObjectStorageModule } from '../../../object-storage/object-storage.module.js';
import { RunsModule } from '../runs/runs.module.js';

import { HarnessCancellationService } from './harness-cancellation.service.js';
import { HarnessCancellationRelayService } from './harness-cancellation-relay.service.js';
import { HarnessQueueService } from './harness-queue.service.js';

/** Owns parent-request production, file persistence, and cancellation state. */
@Module({})
export class HarnessQueueModule {
  private static readonly registration: DynamicModule = {
    module: HarnessQueueModule,
    exports: [
      HarnessCancellationRelayService,
      HarnessCancellationService,
      HarnessQueueService,
    ],
    imports: [ObjectStorageModule.register(), RunsModule.register()],
    providers: [
      HarnessCancellationRelayService,
      HarnessCancellationService,
      HarnessQueueService,
    ],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return HarnessQueueModule.registration;
  }
}
