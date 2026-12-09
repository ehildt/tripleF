import { DynamicModule, Module } from '@nestjs/common';

import { ProviderOverridesModule } from '../../../provider-overrides/provider-overrides.module.js';
import { KnowledgeModule } from '../knowledge/knowledge.module.js';
import { MemoryModule } from '../memory/memory.module.js';
import { DomainExecutionModule } from '../registry/domain-execution.module.js';

import { ResearchToolProvider } from './research-tool.provider.js';
import { ResearchWorkerService } from './research-worker.service.js';
import { SearchResultAutoFetchService } from './search-result-auto-fetch.service.js';

/** Owns Research tools, bounded auto-fetch, and worker execution. */
@Module({})
export class ResearchModule {
  private static readonly registration: DynamicModule = {
    module: ResearchModule,
    exports: [ResearchWorkerService],
    imports: [
      DomainExecutionModule.register(),
      KnowledgeModule.register(),
      MemoryModule.register(),
      ProviderOverridesModule.register(),
    ],
    providers: [
      ResearchToolProvider,
      ResearchWorkerService,
      SearchResultAutoFetchService,
    ],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return ResearchModule.registration;
  }
}
