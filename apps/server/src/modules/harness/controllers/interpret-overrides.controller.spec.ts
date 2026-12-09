import { describe, expect, it, vi } from 'vitest';

import { InterpretOverridesController } from './interpret-overrides.controller.js';

describe('InterpretOverridesController', () => {
  it('returns the backend-owned effective limit', () => {
    const service = { getConfig: vi.fn(() => ({ maxAttempts: 4 })) };
    const controller = new InterpretOverridesController(service as never);

    expect(controller.getConfig()).toEqual({ maxAttempts: 4 });
  });

  it('waits for a patch to persist before acknowledging it', async () => {
    const service = {
      updateConfig: vi.fn().mockResolvedValue(undefined),
    };
    const controller = new InterpretOverridesController(service as never);

    await expect(controller.updateConfig({ maxAttempts: 5 })).resolves.toEqual({
      success: true,
    });
    expect(service.updateConfig).toHaveBeenCalledWith({ maxAttempts: 5 });
  });

  it('delegates reset to the override owner', async () => {
    const service = {
      resetConfig: vi.fn().mockResolvedValue({ maxAttempts: 3 }),
    };
    const controller = new InterpretOverridesController(service as never);

    await expect(controller.resetConfig()).resolves.toEqual({
      maxAttempts: 3,
    });
  });
});
