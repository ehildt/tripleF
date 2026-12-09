import { DynamicModule, Module } from '@nestjs/common';

import { OllamaModule } from '../../../ollama/ollama.module.js';

import { ToolModelService } from './tool-model.service.js';

/** Owns the shared model-execution boundary used by domain workers. */
@Module({})
export class ToolsModule {
  private static readonly registration: DynamicModule = {
    module: ToolsModule,
    exports: [ToolModelService],
    imports: [OllamaModule.register()],
    providers: [ToolModelService],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return ToolsModule.registration;
  }
}
