import { DynamicModule, Module } from '@nestjs/common';

import { ProviderOverridesModule } from '../../../provider-overrides/provider-overrides.module.js';
import { DomainExecutionModule } from '../registry/domain-execution.module.js';

import { CommerceToolProvider } from './commerce-tool.provider.js';
import { CommerceWorkerService } from './commerce-worker.service.js';

/** Owns the Commerce worker and its isolated tool boundary. */
@Module({})
export class CommerceModule {
  private static readonly registration: DynamicModule = {
    module: CommerceModule,
    exports: [CommerceWorkerService],
    imports: [
      DomainExecutionModule.register(),
      ProviderOverridesModule.register(),
    ],
    providers: [CommerceToolProvider, CommerceWorkerService],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return CommerceModule.registration;
  }
}
