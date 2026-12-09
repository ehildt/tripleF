import { DynamicModule, Module } from '@nestjs/common';
import { PdfModule } from '@triplef/pdf';

import { MemoryClientModule } from '../../../memory-client/memory-client.module.js';
import { ObjectStorageModule } from '../../../object-storage/object-storage.module.js';
import { VisionSupportModule } from '../../domains/vision/vision-support.module.js';

import { DocumentEncyclopediaService } from './encyclopedia/document-encyclopedia.service.js';
import { DocumentManifestService } from './manifest/document-manifest.service.js';
import { DocumentOriginalsService } from './originals/document-originals.service.js';
import { PdfVisionTaskService } from './pdf-vision/pdf-vision-task.service.js';
import { DocumentConversionService } from './document-conversion.service.js';

/** Owns document conversion, stored originals, knowledge indexing, and PDF tasks. */
@Module({})
export class DocumentsModule {
  private static readonly registration: DynamicModule = {
    module: DocumentsModule,
    exports: [
      DocumentConversionService,
      DocumentOriginalsService,
      PdfVisionTaskService,
    ],
    imports: [
      MemoryClientModule.register(),
      ObjectStorageModule.register(),
      PdfModule.registerAsync({ global: true }),
      VisionSupportModule.register(),
    ],
    providers: [
      DocumentConversionService,
      DocumentEncyclopediaService,
      DocumentManifestService,
      DocumentOriginalsService,
      PdfVisionTaskService,
    ],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return DocumentsModule.registration;
  }
}
