import { DynamicModule, Module } from '@nestjs/common';

import { DeadLetterModule } from '../../../dead-letter/dead-letter.module.js';
import { ResponseModule } from '../response/response.module.js';

import { HarnessRunLifecycleService } from './lifecycle/harness-run-lifecycle.service.js';
import { RunsModule } from './runs.module.js';

/** Coordinates durable run ownership with DLQ and terminal response services. */
@Module({})
export class RunCoordinationModule {
  private static readonly registration: DynamicModule = {
    module: RunCoordinationModule,
    exports: [HarnessRunLifecycleService],
    imports: [
      DeadLetterModule.register(),
      ResponseModule.register(),
      RunsModule.register(),
    ],
    providers: [HarnessRunLifecycleService],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return RunCoordinationModule.registration;
  }
}
