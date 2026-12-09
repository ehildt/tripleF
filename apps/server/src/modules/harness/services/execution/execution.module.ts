import { DynamicModule, Module } from '@nestjs/common';

import { ObjectStorageModule } from '../../../object-storage/object-storage.module.js';
import { DomainsModule } from '../../domains/domains.module.js';
import { PublicationModule } from '../publication/publication.module.js';
import { RunsModule } from '../runs/runs.module.js';

import { DurableDomainResultService } from './durable/durable-domain-result.service.js';
import { DomainResultCollectorService } from './domain-result-collector.service.js';
import { DomainUnitExecutionService } from './domain-unit-execution.service.js';
import { ExecuteWorkflowService } from './execute-workflow.service.js';

/** Owns request-local domain execution and parent result collection. */
@Module({})
export class ExecutionModule {
  private static readonly registration: DynamicModule = {
    module: ExecutionModule,
    exports: [DurableDomainResultService, ExecuteWorkflowService],
    imports: [
      DomainsModule.register(),
      ObjectStorageModule.register(),
      PublicationModule.register(),
      RunsModule.register(),
    ],
    providers: [
      DomainResultCollectorService,
      DomainUnitExecutionService,
      DurableDomainResultService,
      ExecuteWorkflowService,
    ],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return ExecutionModule.registration;
  }
}
