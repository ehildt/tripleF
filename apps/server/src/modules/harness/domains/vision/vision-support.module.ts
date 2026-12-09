import { DynamicModule, Module } from '@nestjs/common';

import { ObjectStorageModule } from '../../../object-storage/object-storage.module.js';
import { ProviderOverridesModule } from '../../../provider-overrides/provider-overrides.module.js';
import { SharpModule } from '../../../sharp/sharp.module.js';
import { ResponseModule } from '../../services/response/response.module.js';

import { CloudImageIngestionService } from './cloud-image-ingestion.service.js';
import { ImagePlanExecutionService } from './image-plan-execution.service.js';
import { PdfPageDescribeService } from './pdf-page-describe.service.js';
import { VisionImageResponseService } from './vision-image-response.service.js';
import { VisionRoutingService } from './vision-routing.service.js';
import { VisionToolProvider } from './vision-tool.provider.js';

/** Owns Vision's worker-independent routing, media, and page-description capabilities. */
@Module({})
export class VisionSupportModule {
  private static readonly registration: DynamicModule = {
    module: VisionSupportModule,
    exports: [
      CloudImageIngestionService,
      ImagePlanExecutionService,
      PdfPageDescribeService,
      VisionImageResponseService,
      VisionRoutingService,
      VisionToolProvider,
    ],
    imports: [
      ObjectStorageModule.register(),
      ProviderOverridesModule.register(),
      ResponseModule.register(),
      SharpModule.register(),
    ],
    providers: [
      CloudImageIngestionService,
      ImagePlanExecutionService,
      PdfPageDescribeService,
      VisionImageResponseService,
      VisionRoutingService,
      VisionToolProvider,
    ],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return VisionSupportModule.registration;
  }
}
