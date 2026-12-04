import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ModelWarmupService } from './model-warmup.service.js';

function makeService(enabled = true, origin: 'local' | 'cloud' = 'local') {
  const config = { config: { keepAlive: '30m' } };
  const overrides = {
    getWarmUpModels: vi.fn().mockReturnValue(enabled),
    getConfig: vi.fn().mockReturnValue({
      host: 'http://memory-ollama:11434/api',
      apiKey: 'memory-secret',
    }),
  };
  const ollamaApi = {
    getModels: vi.fn().mockResolvedValue({ models: [] }),
    getModelOrigin: vi.fn().mockReturnValue(origin),
  };
  const service = new ModelWarmupService(
    { debug: vi.fn(), warn: vi.fn() } as never,
    config as never,
    overrides as never,
    ollamaApi as never,
  );
  return { service, overrides, ollamaApi };
}

describe('Memory ModelWarmupService', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('does nothing when Memory warm-up is disabled', () => {
    const { service, ollamaApi } = makeService(false);

    service.warm('maintenance-model');

    expect(ollamaApi.getModels).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('uses Memory connection and keep-alive for a local model', async () => {
    const { service } = makeService();

    service.warm('maintenance-model');

    await vi.waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    expect(fetch).toHaveBeenCalledWith(
      'http://memory-ollama:11434/api/generate',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          model: 'maintenance-model',
          prompt: '',
          keep_alive: '30m',
          stream: false,
        }),
      }),
    );
  });

  it('deduplicates repeated selections', async () => {
    const { service } = makeService();

    service.warm('research-model');
    service.warm('research-model');

    await vi.waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('skips cloud models', async () => {
    const { service, ollamaApi } = makeService(true, 'cloud');

    service.warm('cloud-model');

    await vi.waitFor(() =>
      expect(ollamaApi.getModelOrigin).toHaveBeenCalledWith('cloud-model'),
    );
    expect(fetch).not.toHaveBeenCalled();
  });
});
