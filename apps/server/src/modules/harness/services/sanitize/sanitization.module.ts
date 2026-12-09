import { DynamicModule, Module } from '@nestjs/common';

import { MemoryClientModule } from '../../../memory-client/memory-client.module.js';
import { ProviderOverridesModule } from '../../../provider-overrides/provider-overrides.module.js';
import { SharpModule } from '../../../sharp/sharp.module.js';
import { SanitizeActionService } from '../../actions/sanitize.action.js';
import { HarnessConfigModule } from '../../configs/harness-config.module.js';
import { MemoryModule } from '../../domains/memory/memory.module.js';
import { VisionSupportModule } from '../../domains/vision/vision-support.module.js';
import { SanitizeStepService } from '../engine/steps/sanitize-step.service.js';
import { MediaSanitizationService } from '../media/media-sanitization.service.js';
import { MediaValidationModule } from '../media/media-validation.module.js';
import { ResponseModule } from '../response/response.module.js';

import { SourceContextService } from './source-context.service.js';

/** Owns response-input sanitization, source policy, and media verification. */
@Module({})
export class SanitizationModule {
  private static readonly registration: DynamicModule = {
    module: SanitizationModule,
    exports: [SanitizeActionService, SanitizeStepService],
    imports: [
      HarnessConfigModule.register(),
      MediaValidationModule.register(),
      MemoryClientModule.register(),
      MemoryModule.register(),
      ProviderOverridesModule.register(),
      ResponseModule.register(),
      SharpModule.register(),
      VisionSupportModule.register(),
    ],
    providers: [
      MediaSanitizationService,
      SanitizeActionService,
      SanitizeStepService,
      SourceContextService,
    ],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return SanitizationModule.registration;
  }
}
