import { DynamicModule, Module } from '@nestjs/common';

import { DomainsModule } from '../../domains/domains.module.js';
import { ContextModule } from '../context/context.module.js';
import { EngineModule } from '../engine/engine.module.js';
import { PublicationModule } from '../publication/publication.module.js';
import { HarnessQueueModule } from '../queue/harness-queue.module.js';
import { RunCoordinationModule } from '../runs/run-coordination.module.js';
import { RunsModule } from '../runs/runs.module.js';

import { DurableParentContextService } from './durable-parent-context.service.js';
import { ParentAssistantResponsePublicationService } from './parent-assistant-response-publication.service.js';
import { ParentCheckpointService } from './parent-checkpoint.service.js';
import { ParentRequestExecutionService } from './parent-request-execution.service.js';
import { ParentSuspensionService } from './parent-suspension.service.js';

/** Owns the complete parent-request workflow above its composed feature boundaries. */
@Module({})
export class ParentRequestModule {
  private static readonly registration: DynamicModule = {
    module: ParentRequestModule,
    exports: [DurableParentContextService, ParentRequestExecutionService],
    imports: [
      ContextModule.register(),
      EngineModule.register(),
      HarnessQueueModule.register(),
      PublicationModule.register(),
      RunCoordinationModule.register(),
      RunsModule.register(),
      DomainsModule.register(),
    ],
    providers: [
      DurableParentContextService,
      ParentAssistantResponsePublicationService,
      ParentCheckpointService,
      ParentRequestExecutionService,
      ParentSuspensionService,
    ],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return ParentRequestModule.registration;
  }
}
