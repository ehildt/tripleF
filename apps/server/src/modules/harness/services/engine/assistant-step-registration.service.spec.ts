import { describe, expect, it, vi } from 'vitest';

import type { HarnessContext } from '../context/harness-context.types.js';

import type { RespondStepService } from './steps/respond-step.service.js';
import { AssistantStepRegistrationService } from './assistant-step-registration.service.js';
import type { HarnessStepRegistryService } from './harness-step-registry.service.js';

describe('AssistantStepRegistrationService', () => {
  it('runs the single primary Assistant response after sanitize', async () => {
    const registry = {
      addStep: vi.fn(),
    } as unknown as HarnessStepRegistryService;
    const respond = {
      executeAssistant: vi.fn(async () => {}),
    } as unknown as RespondStepService;
    const service = new AssistantStepRegistrationService(registry, respond);

    service.onModuleInit();

    const step = vi.mocked(registry.addStep).mock.calls[0][0];
    expect(step.id).toBe('domain:assistant');
    expect(step.dependsOn).toEqual(['sanitize']);
    const ctx = {} as HarnessContext;
    await step.handler.execute(ctx);
    expect(respond.executeAssistant).toHaveBeenCalledWith(ctx);
  });
});
