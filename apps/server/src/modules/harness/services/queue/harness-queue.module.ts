import { DynamicModule, Module } from '@nestjs/common';

import { ObjectStorageModule } from '../../../object-storage/object-storage.module.js';

import { HarnessCancellationService } from './harness-cancellation.service.js';
import { HarnessQueueService } from './harness-queue.service.js';

/** Owns parent-request production, file persistence, and cancellation state. */
@Module({})
export class HarnessQueueModule {
  private static readonly registration: DynamicModule = {
    module: HarnessQueueModule,
    exports: [HarnessCancellationService, HarnessQueueService],
    imports: [ObjectStorageModule.register()],
    providers: [HarnessCancellationService, HarnessQueueService],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return HarnessQueueModule.registration;
  }
}
