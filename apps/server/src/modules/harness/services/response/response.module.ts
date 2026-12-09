import { DynamicModule, Module } from '@nestjs/common';

import { ObjectStorageModule } from '../../../object-storage/object-storage.module.js';
import { PersistenceModule } from '../../../persistence/persistence.module.js';
import { ProviderOverridesModule } from '../../../provider-overrides/provider-overrides.module.js';
import { RespondActionService } from '../../actions/respond.action.js';
import { RespondStepService } from '../engine/steps/respond-step.service.js';
import { ResponseDataGuardService } from '../engine/steps/response/response-data-guard.service.js';
import { ResponseEventService } from '../engine/steps/response/response-event.service.js';
import { ResponseFinalizationService } from '../engine/steps/response/response-finalization.service.js';
import { ResponseGalleryService } from '../engine/steps/response/response-gallery.service.js';
import { ResponseGenerationService } from '../engine/steps/response/response-generation.service.js';
import { MediaValidationModule } from '../media/media-validation.module.js';

import { HarnessChatStreamingService } from './harness-chat-streaming.service.js';
import { ResponseValidatorService } from './response-validator.service.js';
import { ShownMediaService } from './shown-media.service.js';

/** Owns response generation, validation, galleries, finalization, and terminal streaming. */
@Module({})
export class ResponseModule {
  private static readonly registration: DynamicModule = {
    module: ResponseModule,
    exports: [
      HarnessChatStreamingService,
      RespondActionService,
      RespondStepService,
      ResponseValidatorService,
      ShownMediaService,
    ],
    imports: [
      MediaValidationModule.register(),
      ObjectStorageModule.register(),
      PersistenceModule.register(),
      ProviderOverridesModule.register(),
    ],
    providers: [
      HarnessChatStreamingService,
      RespondActionService,
      RespondStepService,
      ResponseDataGuardService,
      ResponseEventService,
      ResponseFinalizationService,
      ResponseGalleryService,
      ResponseGenerationService,
      ResponseValidatorService,
      ShownMediaService,
    ],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return ResponseModule.registration;
  }
}
