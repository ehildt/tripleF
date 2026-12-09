import { DynamicModule, Module } from '@nestjs/common';

import { ProviderOverridesModule } from '../../../provider-overrides/provider-overrides.module.js';
import { DomainExecutionModule } from '../registry/domain-execution.module.js';

import { PlacesToolProvider } from './places-tool.provider.js';
import { PlacesWorkerService } from './places-worker.service.js';

/** Owns the Places worker and its isolated provider tools. */
@Module({})
export class PlacesModule {
  private static readonly registration: DynamicModule = {
    module: PlacesModule,
    exports: [PlacesWorkerService],
    imports: [
      DomainExecutionModule.register(),
      ProviderOverridesModule.register(),
    ],
    providers: [PlacesToolProvider, PlacesWorkerService],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return PlacesModule.registration;
  }
}
