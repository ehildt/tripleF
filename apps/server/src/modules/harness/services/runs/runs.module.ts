import { DynamicModule, Module } from '@nestjs/common';

import { DatabaseModule } from '../../../database/database.module.js';
import { DeadLetterModule } from '../../../dead-letter/dead-letter.module.js';
import { ResponseModule } from '../response/response.module.js';

import { HarnessRunRepository } from './harness-run.repository.js';
import { HarnessRunLifecycleService } from './harness-run-lifecycle.service.js';

/** Owns durable run transitions, terminal coordination, and unit claims. */
@Module({})
export class RunsModule {
  private static readonly registration: DynamicModule = {
    module: RunsModule,
    exports: [HarnessRunLifecycleService, HarnessRunRepository],
    imports: [
      DatabaseModule.register(),
      DeadLetterModule.register(),
      ResponseModule.register(),
    ],
    providers: [HarnessRunLifecycleService, HarnessRunRepository],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return RunsModule.registration;
  }
}
