import { DynamicModule, Module } from '@nestjs/common';

import { ProviderOverridesModule } from '../../../provider-overrides/provider-overrides.module.js';
import { DomainExecutionModule } from '../registry/domain-execution.module.js';

import { MediaToolProvider } from './media-tool.provider.js';
import { MediaWorkerService } from './media-worker.service.js';

/** Owns the Media worker and its isolated provider tools. */
@Module({})
export class MediaModule {
  private static readonly registration: DynamicModule = {
    module: MediaModule,
    exports: [MediaWorkerService],
    imports: [
      DomainExecutionModule.register(),
      ProviderOverridesModule.register(),
    ],
    providers: [MediaToolProvider, MediaWorkerService],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return MediaModule.registration;
  }
}
