import { describe, expect, it, vi } from 'vitest';

import type { SharpDefaults } from '../configs/sharp-config.adapter.js';

import { SharpOverridesService } from './sharp-overrides.service.js';

const defaults: SharpDefaults = {
  enabled: true,
  resize: { maxWidth: 768, maxHeight: null, withoutEnlargement: true },
  variants: {
    original: true,
    grayscale: false,
    denoised: false,
    sharpened: false,
    clahe: false,
  },
  parameters: {
    blurSigma: 0.5,
    sharpenSigma: 1,
    sharpenM1: 1,
    sharpenM2: 2,
    contrastLevel: 1.3,
    brightnessLevel: 1.2,
    claheWidth: 8,
    claheHeight: 8,
    claheMaxSlope: 3,
    normalizeLower: 1,
    normalizeUpper: 99,
  },
};

function makeService() {
  const repository = {
    findAll: vi.fn().mockResolvedValue([]),
    upsert: vi.fn().mockResolvedValue(undefined),
  };
  const logger = { debug: vi.fn(), info: vi.fn(), warn: vi.fn() };
  const service = new SharpOverridesService(
    logger as never,
    { defaults } as never,
    repository as never,
  );
  return { service, repository, logger };
}

describe('SharpOverridesService', () => {
  it('persists and applies partial preprocessing edits', async () => {
    const { service, repository } = makeService();

    await service.updateConfig({
      enabled: false,
      resize: { maxWidth: 512 },
      parameters: { blurSigma: 2 },
    });

    expect(repository.upsert).toHaveBeenCalledWith('sharp', {
      enabled: false,
      resize: { maxWidth: 512 },
      variants: {},
      parameters: { blurSigma: 2 },
    });
    expect(service.getConfig()).toEqual({
      ...defaults,
      enabled: false,
      resize: { ...defaults.resize, maxWidth: 512 },
      parameters: { ...defaults.parameters, blurSigma: 2 },
    });
  });

  it('rehydrates persisted Sharp settings on startup', async () => {
    const { service, repository } = makeService();
    repository.findAll.mockResolvedValue([
      { provider: 'interpret', values: { maxAttempts: 2 } },
      {
        provider: 'sharp',
        values: {
          enabled: false,
          variants: { grayscale: true },
          parameters: { sharpenSigma: 2 },
        },
      },
    ]);

    await service.onApplicationBootstrap();

    expect(service.getConfig()).toEqual({
      ...defaults,
      enabled: false,
      variants: { ...defaults.variants, grayscale: true },
      parameters: { ...defaults.parameters, sharpenSigma: 2 },
    });
  });

  it('ignores an invalid persisted Sharp row', async () => {
    const { service, repository, logger } = makeService();
    repository.findAll.mockResolvedValue([
      { provider: 'sharp', values: { resize: { maxWidth: 999 } } },
    ]);

    await service.onApplicationBootstrap();

    expect(service.getConfig()).toEqual(defaults);
    expect(logger.warn).toHaveBeenCalledWith(
      'SharpOverridesService',
      expect.objectContaining({
        msg: 'Ignoring invalid persisted Sharp overrides',
      }),
    );
  });

  it('preserves the previous config and original error when persistence fails', async () => {
    const { service, repository } = makeService();
    const failure = new Error('database unavailable');
    repository.upsert.mockRejectedValue(failure);

    await expect(service.updateConfig({ enabled: false })).rejects.toBe(
      failure,
    );
    expect(service.getConfig()).toEqual(defaults);
  });
});
