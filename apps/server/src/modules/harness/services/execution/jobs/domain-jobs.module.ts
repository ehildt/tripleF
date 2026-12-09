import { DynamicModule, Module } from '@nestjs/common';

import { ParentRequestModule } from '../../parent-request/parent-request.module.js';
import { PublicationModule } from '../../publication/publication.module.js';
import { RunsModule } from '../../runs/runs.module.js';
import { ExecutionModule } from '../execution.module.js';

import { DomainUnitJobExecutionService } from './domain-unit-job-execution.service.js';

/** Owns BullMQ domain-child execution above durable execution and parent context. */
@Module({})
export class DomainJobsModule {
  private static readonly registration: DynamicModule = {
    module: DomainJobsModule,
    exports: [DomainUnitJobExecutionService],
    imports: [
      ExecutionModule.register(),
      ParentRequestModule.register(),
      PublicationModule.register(),
      RunsModule.register(),
    ],
    providers: [DomainUnitJobExecutionService],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return DomainJobsModule.registration;
  }
}
