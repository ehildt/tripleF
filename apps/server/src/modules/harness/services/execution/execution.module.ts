import { DynamicModule, Module } from '@nestjs/common';

import { DomainsModule } from '../../domains/domains.module.js';
import { ExecuteStepService } from '../engine/steps/execute-step.service.js';

import { DomainResultCollectorService } from './domain-result-collector.service.js';
import { DomainUnitExecutionService } from './domain-unit-execution.service.js';
import { ExecuteWorkflowService } from './execute-workflow.service.js';

/** Owns request-local domain execution and parent result collection. */
@Module({})
export class ExecutionModule {
  private static readonly registration: DynamicModule = {
    module: ExecutionModule,
    exports: [ExecuteStepService],
    imports: [DomainsModule.register()],
    providers: [
      DomainResultCollectorService,
      DomainUnitExecutionService,
      ExecuteStepService,
      ExecuteWorkflowService,
    ],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return ExecutionModule.registration;
  }
}
