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
import { InterpretConfigService } from './configs/interpret-config.service.js';
import { NumCtxConfigService } from './configs/numctx-config.service.js';
import { SourceBudgetConfigService } from './configs/source-budget-config.service.js';
import { HarnessController } from './controllers/harness.controller.js';
import { InterpretOverridesController } from './controllers/interpret-overrides.controller.js';
import { AssistantDomainService } from './domains/assistant/assistant-domain.service.js';
import { CommerceToolProvider } from './domains/commerce/commerce-tool.provider.js';
import { CommerceWorkerService } from './domains/commerce/commerce-worker.service.js';
import { FinanceCapabilityService } from './domains/finance/finance-capability.service.js';
import { FinanceToolProvider } from './domains/finance/finance-tool.provider.js';
import { FinanceWorkerService } from './domains/finance/finance-worker.service.js';
import { KnowledgeToolProvider } from './domains/knowledge/knowledge-tool.provider.js';
import { KnowledgeWorkerService } from './domains/knowledge/knowledge-worker.service.js';
import { MediaToolProvider } from './domains/media/media-tool.provider.js';
import { MediaWorkerService } from './domains/media/media-worker.service.js';
import { CognitionContextService } from './domains/memory/cognition-context.service.js';
import { MemoryToolProvider } from './domains/memory/memory-tool.provider.js';
import { MemoryWorkerService } from './domains/memory/memory-worker.service.js';
import { ObsidianCurationService } from './domains/obsidian/obsidian-curation.service.js';
import { ObsidianToolProvider } from './domains/obsidian/obsidian-tool.provider.js';
import { ObsidianWorkerService } from './domains/obsidian/obsidian-worker.service.js';
import { PlacesToolProvider } from './domains/places/places-tool.provider.js';
import { PlacesWorkerService } from './domains/places/places-worker.service.js';
import { DOMAIN_REGISTRATIONS } from './domains/registry/domain-registry.constant.js';
import { DomainRegistryService } from './domains/registry/domain-registry.service.js';
import type { DomainRegistration } from './domains/registry/domain-worker.model.js';
import { DomainWorkerExecutorService } from './domains/registry/domain-worker-executor.service.js';
import { ResearchToolProvider } from './domains/research/research-tool.provider.js';
import { ResearchWorkerService } from './domains/research/research-worker.service.js';
import { SearchResultAutoFetchService } from './domains/research/search-result-auto-fetch.service.js';
import { CloudImageIngestionService } from './domains/vision/cloud-image-ingestion.service.js';
import { VisionImageExecutionService } from './domains/vision/execution/vision-image-execution.service.js';
import { VisionPdfExecutionService } from './domains/vision/execution/vision-pdf-execution.service.js';
import { ImagePlanExecutionService } from './domains/vision/image-plan-execution.service.js';
import { PdfPageDescribeService } from './domains/vision/pdf-page-describe.service.js';
import { VisionImageResponseService } from './domains/vision/vision-image-response.service.js';
import { VisionRoutingService } from './domains/vision/vision-routing.service.js';
import { VisionToolProvider } from './domains/vision/vision-tool.provider.js';
import { VisionWorkerService } from './domains/vision/vision-worker.service.js';
import { HarnessContextService } from './services/context/harness-context.service.js';
import { DocumentConversionService } from './services/documents/document-conversion.service.js';
import { DocumentEncyclopediaService } from './services/documents/encyclopedia/document-encyclopedia.service.js';
import { DocumentManifestService } from './services/documents/manifest/document-manifest.service.js';
import { DocumentOriginalsService } from './services/documents/originals/document-originals.service.js';
import { PdfVisionTaskService } from './services/documents/pdf-vision/pdf-vision-task.service.js';
import { AssistantStepRegistrationService } from './services/engine/assistant-step-registration.service.js';
import { CoreLifecycleStepRegistrationService } from './services/engine/core-lifecycle-step-registration.service.js';
import { HarnessStepEngineService } from './services/engine/harness-step-engine.service.js';
import { HarnessStepRegistryService } from './services/engine/harness-step-registry.service.js';
import { ExecuteStepService } from './services/engine/steps/execute-step.service.js';
import { InterpretStepService } from './services/engine/steps/interpret-step.service.js';
import { ClarificationLocalizationService } from './services/engine/steps/interpretation/clarification-localization.service.js';
import { ClarificationResolutionService } from './services/engine/steps/interpretation/clarification-resolution.service.js';
import { DomainPlanRecordingService } from './services/engine/steps/interpretation/domain-plan-recording.service.js';
import { IntentPolicyService } from './services/engine/steps/interpretation/intent-policy.service.js';
import { InterpretMemoryContextService } from './services/engine/steps/interpretation/interpret-memory-context.service.js';
import { InterpretPassService } from './services/engine/steps/interpretation/interpret-pass.service.js';
import { MemoryProfileStepService } from './services/engine/steps/memory-profile-step.service.js';
import { RespondStepService } from './services/engine/steps/respond-step.service.js';
import { ResponseDataGuardService } from './services/engine/steps/response/response-data-guard.service.js';
import { ResponseEventService } from './services/engine/steps/response/response-event.service.js';
import { ResponseFinalizationService } from './services/engine/steps/response/response-finalization.service.js';
import { ResponseGalleryService } from './services/engine/steps/response/response-gallery.service.js';
import { ResponseGenerationService } from './services/engine/steps/response/response-generation.service.js';
import { SanitizeStepService } from './services/engine/steps/sanitize-step.service.js';
import { VectorizeStepService } from './services/engine/steps/vectorize-step.service.js';
import { DomainResultCollectorService } from './services/execution/domain-result-collector.service.js';
import { DomainUnitExecutionService } from './services/execution/domain-unit-execution.service.js';
import { ExecuteWorkflowService } from './services/execution/execute-workflow.service.js';
import { MediaSanitizationService } from './services/media/media-sanitization.service.js';
import { MediaUrlValidatorService } from './services/media/media-url-validator.service.js';
import { InterpretOverridesService } from './services/overrides/interpret-overrides.service.js';
import { ClassifierCapabilityService } from './services/planning/classifier-capability.service.js';
import { HarnessCancellationService } from './services/queue/harness-cancellation.service.js';
import { HarnessQueueService } from './services/queue/harness-queue.service.js';
import { HarnessChatStreamingService } from './services/response/harness-chat-streaming.service.js';
import { ResponseValidatorService } from './services/response/response-validator.service.js';
import { ShownMediaService } from './services/response/shown-media.service.js';
import { SourceContextService } from './services/sanitize/source-context.service.js';
import { ToolModelService } from './services/tools/tool-model.service.js';

@Module({})
export class HarnessModule {
  private static readonly registration: DynamicModule = {
    module: HarnessModule,
    controllers: [HarnessController, InterpretOverridesController],
    exports: [
      InterpretConfigService,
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
      InterpretConfigService,
      InterpretOverridesService,
      NumCtxConfigService,
      SourceBudgetConfigService,
      DocumentConversionService,
      DocumentEncyclopediaService,
      DocumentManifestService,
      DocumentOriginalsService,
      PdfVisionTaskService,
      PdfPageDescribeService,
      HarnessCancellationService,
      HarnessChatStreamingService,
      HarnessContextService,
      HarnessQueueService,
      HarnessStepEngineService,
      CoreLifecycleStepRegistrationService,
      AssistantStepRegistrationService,
      HarnessStepRegistryService,
      DomainPlanRecordingService,
      InterpretPassService,
      InterpretMemoryContextService,
      ClarificationResolutionService,
      IntentPolicyService,
      ClarificationLocalizationService,
      InterpretStepService,
      InterpretActionService,
      ExecuteStepService,
      ExecuteWorkflowService,
      DomainUnitExecutionService,
      DomainResultCollectorService,
      ImagePlanExecutionService,
      VisionImageExecutionService,
      VisionPdfExecutionService,
      VisionImageResponseService,
      VisionRoutingService,
      FinanceCapabilityService,
      ClassifierCapabilityService,
      SearchResultAutoFetchService,
      ObsidianCurationService,
      ToolModelService,
      SanitizeStepService,
      SanitizeActionService,
      ResponseGalleryService,
      ResponseEventService,
      ResponseGenerationService,
      ResponseDataGuardService,
      ResponseFinalizationService,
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
      DomainWorkerExecutorService,
      DomainRegistryService,
      AssistantDomainService,
      VisionWorkerService,
      VisionToolProvider,
      ResearchWorkerService,
      ResearchToolProvider,
      MediaWorkerService,
      MediaToolProvider,
      CommerceWorkerService,
      CommerceToolProvider,
      PlacesWorkerService,
      PlacesToolProvider,
      FinanceWorkerService,
      FinanceToolProvider,
      ObsidianWorkerService,
      ObsidianToolProvider,
      MemoryWorkerService,
      MemoryToolProvider,
      KnowledgeWorkerService,
      KnowledgeToolProvider,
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

  /**
   * Shared registration object: this app uses Nest's default by-reference
   * dynamic-module ids, so one object per module class keeps multi-site
   * imports a single shared instance (static-module singleton semantics).
   */
  static register(): DynamicModule {
    return HarnessModule.registration;
  }
}
