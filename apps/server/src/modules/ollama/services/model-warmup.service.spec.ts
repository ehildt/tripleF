import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ModelWarmupService } from './model-warmup.service.js';

function makeService(enabled = true, origin: 'local' | 'cloud' = 'local') {
  const config = { config: { keepAlive: '10m' } };
  const overrides = {
    getWarmUpModels: vi.fn().mockReturnValue(enabled),
    getConfig: vi.fn().mockReturnValue({
      host: 'http://ollama:11434/api',
      apiKey: 'secret',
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

describe('ModelWarmupService', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('does nothing when persisted warm-up is disabled', () => {
    const { service, ollamaApi } = makeService(false);

    service.warm('llama3.2:3b');

    expect(ollamaApi.getModels).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('loads a local model with the configured keep-alive', async () => {
    const { service } = makeService();

    service.warm('llama3.2:3b');

    await vi.waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    expect(fetch).toHaveBeenCalledWith(
      'http://ollama:11434/api/generate',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          model: 'llama3.2:3b',
          prompt: '',
          keep_alive: '10m',
          stream: false,
        }),
      }),
    );
  });

  it('deduplicates warm-up inside the five-minute window', async () => {
    const { service } = makeService();

    service.warm('llama3.2:3b');
    service.warm('llama3.2:3b');

    await vi.waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('skips cloud models after resolving their origin', async () => {
    const { service, ollamaApi } = makeService(true, 'cloud');

    service.warm('cloud-model:latest');

    await vi.waitFor(() =>
      expect(ollamaApi.getModelOrigin).toHaveBeenCalledWith(
        'cloud-model:latest',
      ),
    );
    expect(fetch).not.toHaveBeenCalled();
  });
});
