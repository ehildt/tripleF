import { DynamicModule, Module } from '@nestjs/common';

import { MemoryClientModule } from '../../../memory-client/memory-client.module.js';
import { DomainExecutionModule } from '../registry/domain-execution.module.js';

import { KnowledgeToolProvider } from './knowledge-tool.provider.js';
import { KnowledgeWorkerService } from './knowledge-worker.service.js';

/** Owns Knowledge worker execution and its read-only encyclopedia tools. */
@Module({})
export class KnowledgeModule {
  private static readonly registration: DynamicModule = {
    module: KnowledgeModule,
    exports: [KnowledgeToolProvider, KnowledgeWorkerService],
    imports: [DomainExecutionModule.register(), MemoryClientModule.register()],
    providers: [KnowledgeToolProvider, KnowledgeWorkerService],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return KnowledgeModule.registration;
  }
}
