import { DynamicModule, Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';
import { ObjectStorageModule } from '../object-storage/object-storage.module.js';

import { DeadLetterController } from './controllers/dead-letter.controller.js';
import { DlqEventsService } from './services/dlq-events.service.js';
import { JobReinstatementService } from './services/job-reinstatement.service.js';
import { LifecycleService } from './services/lifecycle.service.js';
import { DeadLetterRepository } from './services/repository.service.js';

@Module({})
export class DeadLetterModule {
  private static readonly registration: DynamicModule = {
    module: DeadLetterModule,
    controllers: [DeadLetterController],
    exports: [DeadLetterRepository, DlqEventsService, LifecycleService],
    imports: [DatabaseModule.register(), ObjectStorageModule.register()],
    providers: [
      DeadLetterRepository,
      DlqEventsService,
      LifecycleService,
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
