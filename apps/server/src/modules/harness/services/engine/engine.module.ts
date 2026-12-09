import { DynamicModule, Module } from '@nestjs/common';

import { ExecutionModule } from '../execution/execution.module.js';
import { ResponseModule } from '../response/response.module.js';
import { SanitizationModule } from '../sanitize/sanitization.module.js';

import { ExecuteStepService } from './steps/execute-step.service.js';
import { InterpretationModule } from './steps/interpretation/interpretation.module.js';
import { MemoryStepsModule } from './steps/memory-steps.module.js';
import { AssistantStepRegistrationService } from './assistant-step-registration.service.js';
import { CoreLifecycleStepRegistrationService } from './core-lifecycle-step-registration.service.js';
import { HarnessStepEngineService } from './harness-step-engine.service.js';
import { HarnessStepRegistryService } from './harness-step-registry.service.js';

/** Owns the executable step registry and core/Assistant lifecycle registrations. */
@Module({})
export class EngineModule {
  private static readonly registration: DynamicModule = {
    module: EngineModule,
    exports: [HarnessStepEngineService, HarnessStepRegistryService],
    imports: [
      ExecutionModule.register(),
      InterpretationModule.register(),
      MemoryStepsModule.register(),
      ResponseModule.register(),
      SanitizationModule.register(),
    ],
    providers: [
      AssistantStepRegistrationService,
      CoreLifecycleStepRegistrationService,
      ExecuteStepService,
      HarnessStepEngineService,
      HarnessStepRegistryService,
    ],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return EngineModule.registration;
  }
}
