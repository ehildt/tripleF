import { DynamicModule, Module } from '@nestjs/common';

import { DatabaseModule } from '../../../database/database.module.js';
import { ResponseModule } from '../response/response.module.js';

import { RunAcquisitionRepository } from './acquisition/run-acquisition.repository.js';
import { DomainUnitCancellationRepository } from './cancellation/domain-unit-cancellation.repository.js';
import { RunCancellationRepository } from './cancellation/run-cancellation.repository.js';
import { RunLifecycleRepository } from './lifecycle/run-lifecycle.repository.js';
import { RunPrismaService } from './persistence/run-prisma.service.js';
import { DomainPlanRepository } from './plan/domain-plan.repository.js';
import { RunRetentionRepository } from './retention/run-retention.repository.js';
import { DomainRoutingRepository } from './routing/domain-routing.repository.js';
import { DomainUnitClaimRepository } from './units/domain-unit-claim.repository.js';
import { DomainUnitExecutionRepository } from './units/domain-unit-execution.repository.js';

/** Owns durable run persistence, plan topology, claims, and retention. */
@Module({})
export class RunsModule {
  private static readonly registration: DynamicModule = {
    module: RunsModule,
    exports: [
      DomainPlanRepository,
      DomainRoutingRepository,
      DomainUnitClaimRepository,
      DomainUnitExecutionRepository,
      RunAcquisitionRepository,
      RunCancellationRepository,
      RunLifecycleRepository,
      RunPrismaService,
      RunRetentionRepository,
    ],
    imports: [DatabaseModule.register(), ResponseModule.register()],
    providers: [
      DomainPlanRepository,
      DomainRoutingRepository,
      DomainUnitCancellationRepository,
      DomainUnitClaimRepository,
      DomainUnitExecutionRepository,
      RunAcquisitionRepository,
      RunCancellationRepository,
      RunLifecycleRepository,
      RunPrismaService,
      RunRetentionRepository,
    ],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return RunsModule.registration;
  }
}
