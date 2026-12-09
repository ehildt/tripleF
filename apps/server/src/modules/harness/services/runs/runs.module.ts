import { DynamicModule, Module } from '@nestjs/common';

import { DatabaseModule } from '../../../database/database.module.js';
import { DeadLetterModule } from '../../../dead-letter/dead-letter.module.js';
import { ResponseModule } from '../response/response.module.js';

import { DomainPlanRepository } from './domain-plan.repository.js';
import { DomainRoutingRepository } from './domain-routing.repository.js';
import { DomainUnitClaimRepository } from './domain-unit-claim.repository.js';
import { DomainUnitExecutionRepository } from './domain-unit-execution.repository.js';
import { HarnessRunLifecycleService } from './harness-run-lifecycle.service.js';
import { RunLifecycleRepository } from './run-lifecycle.repository.js';
import { RunPrismaService } from './run-prisma.service.js';

/** Owns durable run lifecycle, plan topology, unit claims, and routing reads. */
@Module({})
export class RunsModule {
  private static readonly registration: DynamicModule = {
    module: RunsModule,
    exports: [
      DomainPlanRepository,
      DomainRoutingRepository,
      DomainUnitClaimRepository,
      DomainUnitExecutionRepository,
      HarnessRunLifecycleService,
      RunLifecycleRepository,
      RunPrismaService,
    ],
    imports: [
      DatabaseModule.register(),
      DeadLetterModule.register(),
      ResponseModule.register(),
    ],
    providers: [
      DomainPlanRepository,
      DomainRoutingRepository,
      DomainUnitClaimRepository,
      DomainUnitExecutionRepository,
      HarnessRunLifecycleService,
      RunLifecycleRepository,
      RunPrismaService,
    ],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return RunsModule.registration;
  }
}
