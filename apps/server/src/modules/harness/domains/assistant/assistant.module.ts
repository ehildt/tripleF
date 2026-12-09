import { DynamicModule, Module } from '@nestjs/common';

import { AssistantDomainService } from './assistant-domain.service.js';

/** Owns the primary Assistant domain registration. */
@Module({})
export class AssistantModule {
  private static readonly registration: DynamicModule = {
    module: AssistantModule,
    exports: [AssistantDomainService],
    providers: [AssistantDomainService],
  };

  /** Preserve one module identity across optionless imports. */
  static register(): DynamicModule {
    return AssistantModule.registration;
  }
}
