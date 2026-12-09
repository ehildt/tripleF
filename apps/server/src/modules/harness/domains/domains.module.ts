import { DynamicModule, Module } from '@nestjs/common';

import { AssistantModule } from './assistant/assistant.module.js';
import { AssistantDomainService } from './assistant/assistant-domain.service.js';
import { CommerceModule } from './commerce/commerce.module.js';
import { CommerceWorkerService } from './commerce/commerce-worker.service.js';
import { FinanceModule } from './finance/finance.module.js';
import { FinanceWorkerService } from './finance/finance-worker.service.js';
import { KnowledgeModule } from './knowledge/knowledge.module.js';
import { KnowledgeWorkerService } from './knowledge/knowledge-worker.service.js';
import { MediaModule } from './media/media.module.js';
import { MediaWorkerService } from './media/media-worker.service.js';
import { MemoryModule } from './memory/memory.module.js';
import { MemoryWorkerService } from './memory/memory-worker.service.js';
import { ObsidianModule } from './obsidian/obsidian.module.js';
import { ObsidianWorkerService } from './obsidian/obsidian-worker.service.js';
import { PlacesModule } from './places/places.module.js';
import { PlacesWorkerService } from './places/places-worker.service.js';
import { DOMAIN_REGISTRATIONS } from './registry/domain-registry.constant.js';
import { DomainRegistryService } from './registry/domain-registry.service.js';
import type { DomainRegistration } from './registry/domain-worker.model.js';
import { ResearchModule } from './research/research.module.js';
import { ResearchWorkerService } from './research/research-worker.service.js';
import { VisionModule } from './vision/vision.module.js';
import { VisionWorkerService } from './vision/vision-worker.service.js';

/** Composes the domain catalog exclusively from workers owned by domain modules. */
@Module({})
export class DomainsModule {
  private static readonly registration: DynamicModule = {
    module: DomainsModule,
    exports: [DomainRegistryService],
    imports: [
      AssistantModule.register(),
      VisionModule.register(),
      ResearchModule.register(),
      MediaModule.register(),
      CommerceModule.register(),
      PlacesModule.register(),
      FinanceModule.register(),
      ObsidianModule.register(),
      MemoryModule.register(),
      KnowledgeModule.register(),
    ],
    providers: [
      DomainRegistryService,
      {
        provide: DOMAIN_REGISTRATIONS,
        useFactory: (
          ...registrations: readonly DomainRegistration[]
        ): readonly DomainRegistration[] => registrations,
        inject: [
          AssistantDomainService,
          VisionWorkerService,
          ResearchWorkerService,
          MediaWorkerService,
          CommerceWorkerService,
          PlacesWorkerService,
          FinanceWorkerService,
          ObsidianWorkerService,
          MemoryWorkerService,
          KnowledgeWorkerService,
        ],
      },
    ],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return DomainsModule.registration;
  }
}
