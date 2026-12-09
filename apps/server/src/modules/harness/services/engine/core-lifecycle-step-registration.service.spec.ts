import { describe, expect, it, vi } from 'vitest';

import type { HarnessContext } from '../context/harness-context.types.js';

import type { ExecuteStepService } from './steps/execute-step.service.js';
import type { InterpretStepService } from './steps/interpret-step.service.js';
import type { MemoryProfileStepService } from './steps/memory-profile-step.service.js';
import type { SanitizeStepService } from './steps/sanitize-step.service.js';
import type { VectorizeStepService } from './steps/vectorize-step.service.js';
import { CoreLifecycleStepRegistrationService } from './core-lifecycle-step-registration.service.js';
import type { HarnessStepRegistryService } from './harness-step-registry.service.js';

describe('CoreLifecycleStepRegistrationService', () => {
  it('registers execution and sanitization before the primary Assistant', async () => {
    const registry = {
      addStep: vi.fn().mockReturnThis(),
    } as unknown as HarnessStepRegistryService;
    const executeStep = { execute: vi.fn(async () => {}) };
    const sanitizeStep = { execute: vi.fn(async () => {}) };
    const service = new CoreLifecycleStepRegistrationService(
      registry,
      { execute: vi.fn() } as unknown as InterpretStepService,
      executeStep as unknown as ExecuteStepService,
      sanitizeStep as unknown as SanitizeStepService,
      { execute: vi.fn() } as unknown as MemoryProfileStepService,
      { execute: vi.fn() } as unknown as VectorizeStepService,
    );

    service.onModuleInit();

    const steps = vi.mocked(registry.addStep).mock.calls.map(([step]) => step);
    expect(steps.map((step) => step.id)).toEqual([
      'interpret',
      'execute',
      'sanitize',
      'memoryProfile',
      'vectorize',
    ]);
    expect(steps.find((step) => step.id === 'execute')?.dependsOn).toEqual([
      'interpret',
    ]);
    expect(steps.find((step) => step.id === 'sanitize')?.dependsOn).toEqual([
      'execute',
    ]);

    const ctx = {} as HarnessContext;
    await steps.find((step) => step.id === 'execute')?.handler.execute(ctx);
    await steps.find((step) => step.id === 'sanitize')?.handler.execute(ctx);
    expect(executeStep.execute).toHaveBeenCalledWith(ctx);
    expect(sanitizeStep.execute).toHaveBeenCalledWith(ctx);
  });
});
