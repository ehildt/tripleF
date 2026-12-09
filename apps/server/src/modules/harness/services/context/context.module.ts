import { DynamicModule, Module } from '@nestjs/common';

import { ObjectStorageModule } from '../../../object-storage/object-storage.module.js';
import { OllamaModule } from '../../../ollama/ollama.module.js';
import { SharpModule } from '../../../sharp/sharp.module.js';
import { DocumentsModule } from '../documents/documents.module.js';
import { EngineModule } from '../engine/engine.module.js';

import { DocumentContextService } from './documents/document-context.service.js';
import { ImageContextService } from './images/image-context.service.js';
import { HarnessContextService } from './harness-context.service.js';

/** Owns reconstruction of isolated parent-request execution contexts. */
@Module({})
export class ContextModule {
  private static readonly registration: DynamicModule = {
    module: ContextModule,
    exports: [HarnessContextService],
    imports: [
      DocumentsModule.register(),
      EngineModule.register(),
      ObjectStorageModule.register(),
      OllamaModule.register(),
      SharpModule.register(),
    ],
    providers: [
      DocumentContextService,
      HarnessContextService,
      ImageContextService,
    ],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return ContextModule.registration;
  }
}
