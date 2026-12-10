import { DynamicModule, Module } from '@nestjs/common';

import { DatabaseModule } from '../../../database/database.module.js';
import { DomainsModule } from '../../domains/domains.module.js';
import { HarnessQueueModule } from '../queue/harness-queue.module.js';
import { RunsModule } from '../runs/runs.module.js';

import { DomainUnitCompletionRepository } from './domain-unit-completion.repository.js';
import { HandoffRepository } from './handoff.repository.js';
import { OutboxRepository } from './outbox.repository.js';
import { OutboxRelayService } from './outbox-relay.service.js';
import { OutputCommitService } from './output-commit.service.js';
import { OutputPublicationService } from './output-publication.service.js';
import { PublicationPrismaService } from './publication-prisma.service.js';
import { PublicationRecoveryService } from './publication-recovery.service.js';
import { UnitCompletionService } from './unit-completion.service.js';

/** Owns durable handoff/outbox persistence without activating output dispatch. */
@Module({})
export class PublicationModule {
  private static readonly registration: DynamicModule = {
    module: PublicationModule,
    exports: [
      HandoffRepository,
      OutboxRepository,
      OutputPublicationService,
      PublicationRecoveryService,
    ],
    imports: [
      DatabaseModule.register(),
      DomainsModule.register(),
      HarnessQueueModule.register(),
      RunsModule.register(),
    ],
    providers: [
      DomainUnitCompletionRepository,
      HandoffRepository,
      OutboxRelayService,
      OutboxRepository,
      OutputCommitService,
      OutputPublicationService,
      PublicationPrismaService,
      PublicationRecoveryService,
      UnitCompletionService,
    ],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return PublicationModule.registration;
  }
}
