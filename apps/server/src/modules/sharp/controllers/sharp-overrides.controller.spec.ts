import { describe, expect, it, vi } from 'vitest';

import { SharpOverridesController } from './sharp-overrides.controller.js';

describe('SharpOverridesController', () => {
  it('waits for persistence before acknowledging an update', async () => {
    let completeUpdate = () => {};
    const update = new Promise<void>((resolve) => {
      completeUpdate = resolve;
    });
    const overrides = { updateConfig: vi.fn(() => update) };
    const controller = new SharpOverridesController(
      overrides as never,
      {} as never,
    );

    let settled = false;
    const response = controller
      .updateConfig({ enabled: false })
      .then((value) => {
        settled = true;
        return value;
      });
    await Promise.resolve();
    expect(settled).toBe(false);

    completeUpdate();
    await expect(response).resolves.toEqual({ success: true });
    expect(overrides.updateConfig).toHaveBeenCalledWith({ enabled: false });
  });
});
