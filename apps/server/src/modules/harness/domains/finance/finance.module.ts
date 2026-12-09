import { DynamicModule, Module } from '@nestjs/common';

import { ProviderOverridesModule } from '../../../provider-overrides/provider-overrides.module.js';
import { StockDataModule } from '../../../stock-data/stock-data.module.js';
import { DomainExecutionModule } from '../registry/domain-execution.module.js';

import { FinanceCapabilityService } from './finance-capability.service.js';
import { FinanceToolProvider } from './finance-tool.provider.js';
import { FinanceWorkerService } from './finance-worker.service.js';

/** Owns Finance capability discovery, tools, and worker execution. */
@Module({})
export class FinanceModule {
  private static readonly registration: DynamicModule = {
    module: FinanceModule,
    exports: [FinanceWorkerService],
    imports: [
      DomainExecutionModule.register(),
      ProviderOverridesModule.register(),
      StockDataModule.register(),
    ],
    providers: [
      FinanceCapabilityService,
      FinanceToolProvider,
      FinanceWorkerService,
    ],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return FinanceModule.registration;
  }
}
