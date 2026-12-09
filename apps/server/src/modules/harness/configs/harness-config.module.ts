import { DynamicModule, Module } from '@nestjs/common';

import { InterpretConfigService } from './interpret-config.service.js';
import { NumCtxConfigService } from './numctx-config.service.js';
import { SourceBudgetConfigService } from './source-budget-config.service.js';

/** Owns Harness environment-backed configuration services. */
@Module({})
export class HarnessConfigModule {
  private static readonly registration: DynamicModule = {
    module: HarnessConfigModule,
    exports: [
      InterpretConfigService,
      NumCtxConfigService,
      SourceBudgetConfigService,
    ],
    providers: [
      InterpretConfigService,
      NumCtxConfigService,
      SourceBudgetConfigService,
    ],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return HarnessConfigModule.registration;
  }
}
