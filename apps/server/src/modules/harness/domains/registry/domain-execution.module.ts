import { DynamicModule, Module } from '@nestjs/common';

import { ToolsModule } from '../../services/tools/tools.module.js';

import { DomainWorkerExecutorService } from './domain-worker-executor.service.js';

/** Owns the shared request-local worker executor independently from the domain catalog. */
@Module({})
export class DomainExecutionModule {
  private static readonly registration: DynamicModule = {
    module: DomainExecutionModule,
    exports: [DomainWorkerExecutorService],
    imports: [ToolsModule.register()],
    providers: [DomainWorkerExecutorService],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return DomainExecutionModule.registration;
  }
}
