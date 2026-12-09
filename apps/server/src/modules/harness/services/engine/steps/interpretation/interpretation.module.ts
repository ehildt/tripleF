import { DynamicModule, Module } from '@nestjs/common';

import { MemoryClientModule } from '../../../../../memory-client/memory-client.module.js';
import { PersistenceModule } from '../../../../../persistence/persistence.module.js';
import { InterpretActionService } from '../../../../actions/interpret.action.js';
import { HarnessConfigModule } from '../../../../configs/harness-config.module.js';
import { InterpretOverridesController } from '../../../../controllers/interpret-overrides.controller.js';
import { DomainsModule } from '../../../../domains/domains.module.js';
import { VisionSupportModule } from '../../../../domains/vision/vision-support.module.js';
import { InterpretOverridesService } from '../../../overrides/interpret-overrides.service.js';
import { ClassifierCapabilityService } from '../../../planning/classifier-capability.service.js';
import { RunsModule } from '../../../runs/runs.module.js';
import { InterpretStepService } from '../interpret-step.service.js';

import { ClarificationLocalizationService } from './clarification-localization.service.js';
import { ClarificationResolutionService } from './clarification-resolution.service.js';
import { DomainPlanRecordingService } from './domain-plan-recording.service.js';
import { IntentPolicyService } from './intent-policy.service.js';
import { InterpretMemoryContextService } from './interpret-memory-context.service.js';
import { InterpretPassService } from './interpret-pass.service.js';

/** Owns interpretation, clarification, plan recording, and persisted interpretation limits. */
@Module({})
export class InterpretationModule {
  private static readonly registration: DynamicModule = {
    module: InterpretationModule,
    controllers: [InterpretOverridesController],
    exports: [InterpretActionService, InterpretStepService],
    imports: [
      DomainsModule.register(),
      HarnessConfigModule.register(),
      MemoryClientModule.register(),
      PersistenceModule.register(),
      RunsModule.register(),
      VisionSupportModule.register(),
    ],
    providers: [
      ClarificationLocalizationService,
      ClarificationResolutionService,
      ClassifierCapabilityService,
      DomainPlanRecordingService,
      IntentPolicyService,
      InterpretActionService,
      InterpretMemoryContextService,
      InterpretOverridesService,
      InterpretPassService,
      InterpretStepService,
    ],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return InterpretationModule.registration;
  }
}
