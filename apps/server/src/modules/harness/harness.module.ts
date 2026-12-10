import { DynamicModule, Module } from '@nestjs/common';

import { OllamaModule } from '../ollama/ollama.module.js';

import { HarnessConfigModule } from './configs/harness-config.module.js';
import { HarnessController } from './controllers/harness.controller.js';
import { VisionSupportModule } from './domains/vision/vision-support.module.js';
import { ContextModule } from './services/context/context.module.js';
import { DocumentsModule } from './services/documents/documents.module.js';
import { EngineModule } from './services/engine/engine.module.js';
import { InterpretationModule } from './services/engine/steps/interpretation/interpretation.module.js';
import { MemoryStepsModule } from './services/engine/steps/memory-steps.module.js';
import { ExecutionModule } from './services/execution/execution.module.js';
import { DomainJobsModule } from './services/execution/jobs/domain-jobs.module.js';
import { MediaValidationModule } from './services/media/media-validation.module.js';
import { ParentRequestModule } from './services/parent-request/parent-request.module.js';
import { PublicationModule } from './services/publication/publication.module.js';
import { HarnessQueueModule } from './services/queue/harness-queue.module.js';
import { ResponseModule } from './services/response/response.module.js';
import { RunCoordinationModule } from './services/runs/run-coordination.module.js';
import { RunsModule } from './services/runs/runs.module.js';
import { SanitizationModule } from './services/sanitize/sanitization.module.js';

/** Composes the Harness API and its public feature-module boundaries. */
@Module({})
export class HarnessModule {
  private static readonly registration: DynamicModule = {
    module: HarnessModule,
    controllers: [HarnessController],
    exports: [
      HarnessConfigModule,
      DocumentsModule,
      VisionSupportModule,
      ResponseModule,
      MediaValidationModule,
      HarnessQueueModule,
      ParentRequestModule,
      ContextModule,
      EngineModule,
      RunCoordinationModule,
      RunsModule,
      InterpretationModule,
      ExecutionModule,
      DomainJobsModule,
      SanitizationModule,
      MemoryStepsModule,
    ],
    imports: [
      HarnessConfigModule.register(),
      DocumentsModule.register(),
      VisionSupportModule.register(),
      ResponseModule.register(),
      MediaValidationModule.register(),
      HarnessQueueModule.register(),
      ParentRequestModule.register(),
      PublicationModule.register(),
      ContextModule.register(),
      EngineModule.register(),
      RunCoordinationModule.register(),
      RunsModule.register(),
      InterpretationModule.register(),
      ExecutionModule.register(),
      DomainJobsModule.register(),
      SanitizationModule.register(),
      MemoryStepsModule.register(),
      OllamaModule.register(),
    ],
  };

  /**
   * Shared registration object: this app uses Nest's default by-reference
   * dynamic-module ids, so one object per module class keeps multi-site
   * imports a single shared instance (static-module singleton semantics).
   */
  static register(): DynamicModule {
    return HarnessModule.registration;
  }
}
