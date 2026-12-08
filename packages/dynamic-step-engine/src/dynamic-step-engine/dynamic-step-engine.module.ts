import { DynamicModule, Module } from '@nestjs/common';

import { StepEngineService } from './step-engine.service.ts';
import type { AnyStepExecutionContract } from './step-execution.model.ts';
import { StepRegistryService } from './step-registry.service.ts';

/** NestJS module providing one application catalog and its dynamic engine. */
@Module({})
export class DynamicStepEngineModule {
  private static readonly registration: DynamicModule = {
    module: DynamicStepEngineModule,
    providers: [
      StepRegistryService,
      {
        provide: StepEngineService,
        useFactory: (registry: StepRegistryService<AnyStepExecutionContract>) => new StepEngineService(registry),
        inject: [StepRegistryService],
      },
    ],
    exports: [StepRegistryService, StepEngineService],
  };

  /** Return the shared optionless registration to preserve module identity. */
  static register(): DynamicModule {
    return this.registration;
  }
}
