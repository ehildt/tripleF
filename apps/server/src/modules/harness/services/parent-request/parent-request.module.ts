import { DynamicModule, Module } from '@nestjs/common';

import { DomainsModule } from '../../domains/domains.module.js';
import { ContextModule } from '../context/context.module.js';
import { EngineModule } from '../engine/engine.module.js';
import { HarnessQueueModule } from '../queue/harness-queue.module.js';
import { RunsModule } from '../runs/runs.module.js';

import { ParentCheckpointService } from './parent-checkpoint.service.js';
import { ParentRequestExecutionService } from './parent-request-execution.service.js';

/** Owns the complete parent-request workflow above its composed feature boundaries. */
@Module({})
export class ParentRequestModule {
  private static readonly registration: DynamicModule = {
    module: ParentRequestModule,
    exports: [ParentRequestExecutionService],
    imports: [
      ContextModule.register(),
      EngineModule.register(),
      HarnessQueueModule.register(),
      RunsModule.register(),
      DomainsModule.register(),
    ],
    providers: [ParentCheckpointService, ParentRequestExecutionService],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return ParentRequestModule.registration;
  }
}
