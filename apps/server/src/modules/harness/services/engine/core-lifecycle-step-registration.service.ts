import { Injectable, OnModuleInit } from '@nestjs/common';

import { InterpretStepService } from './steps/interpret-step.service.js';
import { MemoryProfileStepService } from './steps/memory-profile-step.service.js';
import { VectorizeStepService } from './steps/vectorize-step.service.js';
import { HarnessStepRegistryService } from './harness-step-registry.service.js';

/** Registers parent-owned lifecycle steps in the core registry. */
@Injectable()
export class CoreLifecycleStepRegistrationService implements OnModuleInit {
  constructor(
    private readonly stepRegistry: HarnessStepRegistryService,
    private readonly interpretStep: InterpretStepService,
    private readonly memoryProfileStep: MemoryProfileStepService,
    private readonly vectorizeStep: VectorizeStepService,
  ) {}

  onModuleInit(): void {
    this.stepRegistry
      .addStep({
        id: 'interpret',
        handler: { execute: (ctx) => this.interpretStep.execute(ctx) },
      })
      // Memory behavior remains parent-owned and runs once per answered turn.
      .addStep({
        id: 'memoryProfile',
        handler: { execute: (ctx) => this.memoryProfileStep.execute(ctx) },
        dependsOn: ['domain:assistant'],
        when: (ctx) => Boolean(ctx.sessionId),
      })
      .addStep({
        id: 'vectorize',
        handler: { execute: (ctx) => this.vectorizeStep.execute(ctx) },
        dependsOn: ['domain:assistant'],
        when: (ctx) => Boolean(ctx.sessionId),
      });
  }
}
