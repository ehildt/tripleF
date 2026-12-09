import { DynamicModule, Module } from '@nestjs/common';

import { MemoryClientModule } from '../../../memory-client/memory-client.module.js';
import { DomainExecutionModule } from '../registry/domain-execution.module.js';

import { CognitionContextService } from './cognition-context.service.js';
import { MemoryToolProvider } from './memory-tool.provider.js';
import { MemoryWorkerService } from './memory-worker.service.js';

/** Owns Memory cognition context, recall tools, and worker execution. */
@Module({})
export class MemoryModule {
  private static readonly registration: DynamicModule = {
    module: MemoryModule,
    exports: [CognitionContextService, MemoryToolProvider, MemoryWorkerService],
    imports: [DomainExecutionModule.register(), MemoryClientModule.register()],
    providers: [
      CognitionContextService,
      MemoryToolProvider,
      MemoryWorkerService,
    ],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return MemoryModule.registration;
  }
}
