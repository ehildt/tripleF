import { DynamicModule, Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';
import { HarnessQueueModule } from '../harness/services/queue/harness-queue.module.js';
import { RunsModule } from '../harness/services/runs/runs.module.js';
import { ObjectStorageModule } from '../object-storage/object-storage.module.js';

import { DeadLetterController } from './controllers/dead-letter.controller.js';
import { DeadLetterRepository } from './services/dead-letter.repository.js';
import { DeadLetterCleanupService } from './services/dead-letter-cleanup.service.js';
import { DeadLetterPrismaService } from './services/dead-letter-prisma.service.js';
import { DeadLetterRetentionRepository } from './services/dead-letter-retention.repository.js';
import { DlqEventsService } from './services/dlq-events.service.js';
import { ApplicationFailureRegistryService } from './services/lifecycle/application-failure-registry.service.js';
import { DeadLetterFailureRepository } from './services/lifecycle/dead-letter-failure.repository.js';
import { FinalFailureService } from './services/lifecycle/final-failure.service.js';
import { LifecycleService } from './services/lifecycle/lifecycle.service.js';
import { RetainedJobRemovalService } from './services/lifecycle/retained-job-removal.service.js';
import { JobReinstatementService } from './services/reinstatement/job-reinstatement.service.js';
import { ReinstatedJobRecoveryService } from './services/reinstatement/reinstated-job-recovery.service.js';
import { ReinstatementRepository } from './services/reinstatement/reinstatement.repository.js';
import { ReinstatementClaimService } from './services/reinstatement/reinstatement-claim.service.js';
import { ReinstatementLeaseService } from './services/reinstatement/reinstatement-lease.service.js';
import { ReinstatementQueueService } from './services/reinstatement/reinstatement-queue.service.js';

@Module({})
export class DeadLetterModule {
  private static readonly registration: DynamicModule = {
    module: DeadLetterModule,
    controllers: [DeadLetterController],
    exports: [
      DeadLetterPrismaService,
      DlqEventsService,
      ApplicationFailureRegistryService,
      FinalFailureService,
      LifecycleService,
    ],
    imports: [
      DatabaseModule.register(),
      ObjectStorageModule.register(),
      HarnessQueueModule.register(),
      RunsModule.register(),
    ],
    providers: [
      DeadLetterPrismaService,
      DeadLetterRepository,
      DeadLetterRetentionRepository,
      DeadLetterFailureRepository,
      ReinstatementRepository,
      DlqEventsService,
      DeadLetterCleanupService,
      ApplicationFailureRegistryService,
      FinalFailureService,
      RetainedJobRemovalService,
      LifecycleService,
      ReinstatementQueueService,
      ReinstatementClaimService,
      ReinstatedJobRecoveryService,
      ReinstatementLeaseService,
      JobReinstatementService,
    ],
  };

  /**
   * Shared registration object: this app uses Nest's default by-reference
   * dynamic-module ids, so one object per module class keeps multi-site
   * imports a single shared instance (static-module singleton semantics).
   */
  static register(): DynamicModule {
    return DeadLetterModule.registration;
  }
}
