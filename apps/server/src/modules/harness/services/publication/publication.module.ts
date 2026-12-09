import { DynamicModule, Module } from '@nestjs/common';

import { DatabaseModule } from '../../../database/database.module.js';
import { DomainsModule } from '../../domains/domains.module.js';

import { HarnessPublicationRepository } from './harness-publication.repository.js';
import { OutputPublicationService } from './output-publication.service.js';

/** Owns durable handoff/outbox persistence without activating output dispatch. */
@Module({})
export class PublicationModule {
  private static readonly registration: DynamicModule = {
    module: PublicationModule,
    exports: [OutputPublicationService],
    imports: [DatabaseModule.register(), DomainsModule.register()],
    providers: [HarnessPublicationRepository, OutputPublicationService],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return PublicationModule.registration;
  }
}
