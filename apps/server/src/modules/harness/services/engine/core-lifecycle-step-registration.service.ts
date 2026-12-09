import { Injectable, OnModuleInit } from '@nestjs/common';

import { ExecuteStepService } from './steps/execute-step.service.js';
import { InterpretStepService } from './steps/interpret-step.service.js';
import { MemoryProfileStepService } from './steps/memory-profile-step.service.js';
import { SanitizeStepService } from './steps/sanitize-step.service.js';
import { VectorizeStepService } from './steps/vectorize-step.service.js';
import { HarnessStepRegistryService } from './harness-step-registry.service.js';

/** Registers parent-owned lifecycle steps in the core registry. */
@Injectable()
export class CoreLifecycleStepRegistrationService implements OnModuleInit {
  constructor(
    private readonly stepRegistry: HarnessStepRegistryService,
    private readonly interpretStep: InterpretStepService,
    private readonly executeStep: ExecuteStepService,
    private readonly sanitizeStep: SanitizeStepService,
    private readonly memoryProfileStep: MemoryProfileStepService,
    private readonly vectorizeStep: VectorizeStepService,
  ) {}

  onModuleInit(): void {
    this.stepRegistry
      .addStep({
        id: 'interpret',
        handler: { execute: (ctx) => this.interpretStep.execute(ctx) },
      })
      .addStep({
        id: 'execute',
        handler: { execute: (ctx) => this.executeStep.execute(ctx) },
        dependsOn: ['interpret'],
      })
      .addStep({
        id: 'sanitize',
        handler: { execute: (ctx) => this.sanitizeStep.execute(ctx) },
        dependsOn: ['execute'],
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
