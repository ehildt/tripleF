import { describe, expect, it, vi } from 'vitest';

import { InterpretOverridesService } from './interpret-overrides.service.js';

function makeService(defaultAttempts = 3) {
  const repository = {
    findAll: vi.fn().mockResolvedValue([]),
    upsert: vi.fn().mockResolvedValue(undefined),
  };
  const logger = { debug: vi.fn(), info: vi.fn(), warn: vi.fn() };
  const service = new InterpretOverridesService(
    logger as never,
    { config: { maxAttempts: defaultAttempts } } as never,
    repository as never,
  );
  return { service, repository, logger };
}

describe('InterpretOverridesService', () => {
  it('uses the environment-backed default without a persisted patch', () => {
    const { service } = makeService(4);
    expect(service.getConfig()).toEqual({ maxAttempts: 4 });
  });

  it('persists and applies a total-attempt override', async () => {
    const { service, repository } = makeService();

    await service.updateConfig({ maxAttempts: 5 });

    expect(repository.upsert).toHaveBeenCalledWith('interpret', {
      maxAttempts: 5,
    });
    expect(service.getConfig()).toEqual({ maxAttempts: 5 });
  });

  it('rehydrates only the interpretation row on startup', async () => {
    const { service, repository } = makeService();
    repository.findAll.mockResolvedValue([
      { provider: 'sharp', values: { enabled: false } },
      { provider: 'interpret', values: { maxAttempts: 2 } },
    ]);

    await service.onApplicationBootstrap();

    expect(service.getConfig()).toEqual({ maxAttempts: 2 });
  });

  it('ignores invalid persisted values', async () => {
    const { service, repository, logger } = makeService();
    repository.findAll.mockResolvedValue([
      { provider: 'interpret', values: { maxAttempts: 100 } },
    ]);

    await service.onApplicationBootstrap();

    expect(service.getConfig()).toEqual({ maxAttempts: 3 });
    expect(logger.warn).toHaveBeenCalledWith(
      'InterpretOverridesService',
      expect.objectContaining({
        msg: 'Ignoring invalid persisted interpretation overrides',
      }),
    );
  });

  it('preserves the previous config and original error when persistence fails', async () => {
    const { service, repository } = makeService();
    const failure = new Error('database unavailable');
    repository.upsert.mockRejectedValue(failure);

    await expect(service.updateConfig({ maxAttempts: 8 })).rejects.toBe(
      failure,
    );
    expect(service.getConfig()).toEqual({ maxAttempts: 3 });
  });

  it('clears the persisted patch and restores the default', async () => {
    const { service, repository } = makeService(6);
    await service.updateConfig({ maxAttempts: 2 });

    await expect(service.resetConfig()).resolves.toEqual({ maxAttempts: 6 });
    expect(repository.upsert).toHaveBeenLastCalledWith('interpret', {});
  });
});
