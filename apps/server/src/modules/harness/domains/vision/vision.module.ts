import { DynamicModule, Module } from '@nestjs/common';

import { ObjectStorageModule } from '../../../object-storage/object-storage.module.js';
import { DocumentsModule } from '../../services/documents/documents.module.js';
import { DomainExecutionModule } from '../registry/domain-execution.module.js';

import { VisionImageExecutionService } from './execution/vision-image-execution.service.js';
import { VisionPdfExecutionService } from './execution/vision-pdf-execution.service.js';
import { VisionSupportModule } from './vision-support.module.js';
import { VisionWorkerService } from './vision-worker.service.js';

/** Owns the Vision worker and its image/PDF execution lanes. */
@Module({})
export class VisionModule {
  private static readonly registration: DynamicModule = {
    module: VisionModule,
    exports: [VisionWorkerService],
    imports: [
      DocumentsModule.register(),
      DomainExecutionModule.register(),
      ObjectStorageModule.register(),
      VisionSupportModule.register(),
    ],
    providers: [
      VisionImageExecutionService,
      VisionPdfExecutionService,
      VisionWorkerService,
    ],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return VisionModule.registration;
  }
}
