import { DynamicModule, Module } from '@nestjs/common';

import { ObjectStorageModule } from '../../../object-storage/object-storage.module.js';
import { DomainsModule } from '../../domains/domains.module.js';
import { PublicationModule } from '../publication/publication.module.js';
import { RunsModule } from '../runs/runs.module.js';

import { DomainDependencyJoinService } from './dispatch/domain-dependency-join.service.js';
import { DomainUnitDispatchService } from './dispatch/domain-unit-dispatch.service.js';
import { OutputDispatchService } from './dispatch/output-dispatch.service.js';
import { DurableDomainResultService } from './durable/durable-domain-result.service.js';
import { DomainExecutionEventService } from './domain-execution-event.service.js';
import { DomainResultCollectorService } from './domain-result-collector.service.js';
import { DomainUnitExecutionService } from './domain-unit-execution.service.js';
import { ExecuteWorkflowService } from './execute-workflow.service.js';

/** Owns durable domain dispatch, isolated execution, and parent result collection. */
@Module({})
export class ExecutionModule {
  private static readonly registration: DynamicModule = {
    module: ExecutionModule,
    exports: [
      DomainExecutionEventService,
      DomainUnitExecutionService,
      DurableDomainResultService,
      ExecuteWorkflowService,
      OutputDispatchService,
    ],
    imports: [
      DomainsModule.register(),
      ObjectStorageModule.register(),
      PublicationModule.register(),
      RunsModule.register(),
    ],
    providers: [
      DomainDependencyJoinService,
      DomainExecutionEventService,
      DomainResultCollectorService,
      DomainUnitDispatchService,
      DomainUnitExecutionService,
      DurableDomainResultService,
      ExecuteWorkflowService,
      OutputDispatchService,
    ],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return ExecutionModule.registration;
  }
}
