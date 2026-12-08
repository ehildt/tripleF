import { Injectable, OnModuleInit } from '@nestjs/common';

import { RespondStepService } from './steps/respond-step.service.js';
import { HarnessStepRegistryService } from './harness-step-registry.service.js';

/** Registers the primary Assistant pipeline in its domain registry. */
@Injectable()
export class AssistantStepRegistrationService implements OnModuleInit {
  constructor(
    private readonly stepRegistry: HarnessStepRegistryService,
    private readonly assistantStep: RespondStepService,
  ) {}

  onModuleInit(): void {
    this.stepRegistry.addStep({
      id: 'domain:assistant',
      handler: { execute: (ctx) => this.assistantStep.executeAssistant(ctx) },
      dependsOn: ['interpret'],
      domain: 'assistant',
      role: 'Assistant',
    });
  }
}
