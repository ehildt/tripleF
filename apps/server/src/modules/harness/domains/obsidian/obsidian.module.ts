import { DynamicModule, Module } from '@nestjs/common';

import { ProviderOverridesModule } from '../../../provider-overrides/provider-overrides.module.js';
import { DomainExecutionModule } from '../registry/domain-execution.module.js';

import { ObsidianCurationService } from './obsidian-curation.service.js';
import { ObsidianToolProvider } from './obsidian-tool.provider.js';
import { ObsidianWorkerService } from './obsidian-worker.service.js';

/** Owns Obsidian curation, operation-grant tools, and worker execution. */
@Module({})
export class ObsidianModule {
  private static readonly registration: DynamicModule = {
    module: ObsidianModule,
    exports: [ObsidianWorkerService],
    imports: [
      DomainExecutionModule.register(),
      ProviderOverridesModule.register(),
    ],
    providers: [
      ObsidianCurationService,
      ObsidianToolProvider,
      ObsidianWorkerService,
    ],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return ObsidianModule.registration;
  }
}
