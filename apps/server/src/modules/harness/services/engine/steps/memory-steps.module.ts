import { DynamicModule, Module } from '@nestjs/common';

import { MemoryClientModule } from '../../../../memory-client/memory-client.module.js';
import { HarnessConfigModule } from '../../../configs/harness-config.module.js';

import { MemoryProfileStepService } from './memory-profile-step.service.js';
import { VectorizeStepService } from './vectorize-step.service.js';

/** Owns post-response memory-profile and vectorization enqueue steps. */
@Module({})
export class MemoryStepsModule {
  private static readonly registration: DynamicModule = {
    module: MemoryStepsModule,
    exports: [MemoryProfileStepService, VectorizeStepService],
    imports: [HarnessConfigModule.register(), MemoryClientModule.register()],
    providers: [MemoryProfileStepService, VectorizeStepService],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return MemoryStepsModule.registration;
  }
}
