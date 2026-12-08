import { HttpModule } from '@nestjs/axios';
import { DynamicModule, Module } from '@nestjs/common';
import { PdfModule } from '@triplef/pdf';

import { MemoryClientModule } from '../memory-client/memory-client.module.js';
import { ObjectStorageModule } from '../object-storage/object-storage.module.js';
import { OllamaModule } from '../ollama/ollama.module.js';
import { PersistenceModule } from '../persistence/persistence.module.js';
import { ProviderOverridesModule } from '../provider-overrides/provider-overrides.module.js';
import { SharpModule } from '../sharp/sharp.module.js';
import { StockDataModule } from '../stock-data/stock-data.module.js';

import { InterpretActionService } from './actions/interpret.action.js';
import { RespondActionService } from './actions/respond.action.js';
import { SanitizeActionService } from './actions/sanitize.action.js';
import { NumCtxConfigService } from './configs/numctx-config.service.js';
import { SourceBudgetConfigService } from './configs/source-budget-config.service.js';
import { HarnessController } from './controllers/harness.controller.js';
import { AssistantDomainService } from './domains/assistant/assistant-domain.service.js';
import { CommerceWorkerService } from './domains/commerce/commerce-worker.service.js';
import { FinanceCapabilityService } from './domains/finance/finance-capability.service.js';
import { FinanceWorkerService } from './domains/finance/finance-worker.service.js';
import { KnowledgeDomainService } from './domains/knowledge/knowledge-domain.service.js';
import { MediaWorkerService } from './domains/media/media-worker.service.js';
import { CognitionContextService } from './domains/memory/cognition-context.service.js';
import { MemoryDomainService } from './domains/memory/memory-domain.service.js';
import { ObsidianCurationService } from './domains/obsidian/obsidian-curation.service.js';
import { ObsidianDomainService } from './domains/obsidian/obsidian-domain.service.js';
import { PlacesWorkerService } from './domains/places/places-worker.service.js';
import { DOMAIN_REGISTRATIONS } from './domains/registry/domain-registry.constant.js';
import { DomainRegistryService } from './domains/registry/domain-registry.service.js';
import type { DomainRegistration } from './domains/registry/domain-worker.model.js';
import { DomainWorkerExecutorService } from './domains/registry/domain-worker-executor.service.js';
import { ResearchWorkerService } from './domains/research/research-worker.service.js';
import { SearchResultAutoFetchService } from './domains/research/search-result-auto-fetch.service.js';
import { CloudImageIngestionService } from './domains/vision/cloud-image-ingestion.service.js';
import { ImagePlanExecutionService } from './domains/vision/image-plan-execution.service.js';
import { PdfPageDescribeService } from './domains/vision/pdf-page-describe.service.js';
import { VisionDomainService } from './domains/vision/vision-domain.service.js';
import { HarnessContextService } from './services/context/harness-context.service.js';
import { DocumentConversionService } from './services/documents/document-conversion.service.js';
import { AssistantStepRegistrationService } from './services/engine/assistant-step-registration.service.js';
import { CoreLifecycleStepRegistrationService } from './services/engine/core-lifecycle-step-registration.service.js';
import { HarnessStepEngineService } from './services/engine/harness-step-engine.service.js';
import { HarnessStepRegistryService } from './services/engine/harness-step-registry.service.js';
import { ExecuteStepService } from './services/engine/steps/execute-step.service.js';
import { InterpretStepService } from './services/engine/steps/interpret-step.service.js';
import { MemoryProfileStepService } from './services/engine/steps/memory-profile-step.service.js';
import { RespondStepService } from './services/engine/steps/respond-step.service.js';
import { SanitizeStepService } from './services/engine/steps/sanitize-step.service.js';
import { VectorizeStepService } from './services/engine/steps/vectorize-step.service.js';
import { ExecuteWorkflowService } from './services/execution/execute-workflow.service.js';
import { LegacyToolExecutionService } from './services/execution/legacy-tool-execution.service.js';
import { MandatoryToolCompletionService } from './services/execution/mandatory-tool-completion.service.js';
import { MediaSanitizationService } from './services/media/media-sanitization.service.js';
import { MediaUrlValidatorService } from './services/media/media-url-validator.service.js';
import { ClassifierCapabilityService } from './services/planning/classifier-capability.service.js';
import { HarnessCancellationService } from './services/queue/harness-cancellation.service.js';
import { HarnessQueueService } from './services/queue/harness-queue.service.js';
import { HarnessChatStreamingService } from './services/response/harness-chat-streaming.service.js';
import { ResponseValidatorService } from './services/response/response-validator.service.js';
import { ShownMediaService } from './services/response/shown-media.service.js';
import { SourceContextService } from './services/sanitize/source-context.service.js';
import { ToolModelService } from './services/tools/tool-model.service.js';
import { ToolSelectionService } from './services/tools/tool-selection.service.js';

@Module({})
export class HarnessModule {
  private static readonly registration: DynamicModule = {
    module: HarnessModule,
    controllers: [HarnessController],
    exports: [
      NumCtxConfigService,
      SourceBudgetConfigService,
      DocumentConversionService,
      PdfPageDescribeService,
      HarnessCancellationService,
      HarnessChatStreamingService,
      HarnessContextService,
      HarnessQueueService,
      HarnessStepEngineService,
      HarnessStepRegistryService,
      InterpretStepService,
      InterpretActionService,
      ExecuteStepService,
      SanitizeStepService,
      SanitizeActionService,
      RespondStepService,
      RespondActionService,
      MemoryProfileStepService,
      VectorizeStepService,
      ResponseValidatorService,
      MediaUrlValidatorService,
      CloudImageIngestionService,
      ShownMediaService,
      ToolSelectionService,
    ],
    imports: [
      HttpModule,
      PdfModule.registerAsync({ global: true }),
      MemoryClientModule.register(),
      ObjectStorageModule.register(),
      OllamaModule.register(),
      PersistenceModule.register(),
      ProviderOverridesModule.register(),
      SharpModule.register(),
      StockDataModule.register(),
    ],
    providers: [
      NumCtxConfigService,
      SourceBudgetConfigService,
      DocumentConversionService,
      PdfPageDescribeService,
      HarnessCancellationService,
      HarnessChatStreamingService,
      HarnessContextService,
      HarnessQueueService,
      HarnessStepEngineService,
      CoreLifecycleStepRegistrationService,
      AssistantStepRegistrationService,
      HarnessStepRegistryService,
      InterpretStepService,
      InterpretActionService,
      ExecuteStepService,
      ExecuteWorkflowService,
      ImagePlanExecutionService,
      LegacyToolExecutionService,
      MandatoryToolCompletionService,
      FinanceCapabilityService,
      ClassifierCapabilityService,
      SearchResultAutoFetchService,
      ObsidianCurationService,
      ToolModelService,
      SanitizeStepService,
      SanitizeActionService,
      RespondStepService,
      RespondActionService,
      MemoryProfileStepService,
      VectorizeStepService,
      ResponseValidatorService,
      MediaUrlValidatorService,
      CloudImageIngestionService,
      ShownMediaService,
      MediaSanitizationService,
      SourceContextService,
      CognitionContextService,
      ToolSelectionService,
      DomainWorkerExecutorService,
      DomainRegistryService,
      AssistantDomainService,
      VisionDomainService,
      ResearchWorkerService,
      MediaWorkerService,
      CommerceWorkerService,
      PlacesWorkerService,
      FinanceWorkerService,
      ObsidianDomainService,
      MemoryDomainService,
      KnowledgeDomainService,
      {
        provide: DOMAIN_REGISTRATIONS,
        useFactory: (
          ...registrations: readonly DomainRegistration[]
        ): readonly DomainRegistration[] => registrations,
        inject: [
          AssistantDomainService,
          VisionDomainService,
          ResearchWorkerService,
          MediaWorkerService,
          CommerceWorkerService,
          PlacesWorkerService,
          FinanceWorkerService,
          ObsidianDomainService,
          MemoryDomainService,
          KnowledgeDomainService,
        ],
      },
    ],
  };

  /**
   * Shared registration object: this app uses Nest's default by-reference
   * dynamic-module ids, so one object per module class keeps multi-site
   * imports a single shared instance (static-module singleton semantics).
   */
  static register(): DynamicModule {
    return HarnessModule.registration;
  }
}
