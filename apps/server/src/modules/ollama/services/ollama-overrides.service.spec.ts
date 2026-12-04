import { describe, expect, it, vi } from 'vitest';

import { OllamaOverridesService } from './ollama-overrides.service.js';

function makeService(options: { apiKey?: string } = {}) {
  const envApiKey = 'apiKey' in options ? options.apiKey : 'env-key';
  const ollamaCfg = {
    config: { host: 'http://env-ollama:11434/api', apiKey: envApiKey },
  };
  const repository = {
    findAll: vi.fn().mockResolvedValue([]),
    upsert: vi.fn().mockResolvedValue(undefined),
    deleteByProvider: vi.fn().mockResolvedValue(undefined),
  };
  const cipher = {
    decrypt: vi.fn().mockImplementation((value: string) => value),
    encrypt: vi.fn().mockImplementation((value: string) => `enc:${value}`),
    needsReEncryption: vi.fn().mockReturnValue(false),
  };
  const service = new OllamaOverridesService(
    { debug: vi.fn(), warn: vi.fn() } as never,
    ollamaCfg as never,
    repository as never,
    cipher as never,
  );
  return { service, repository, cipher };
}

describe('OllamaOverridesService', () => {
  it('enables server warm-up by default for a local installation', () => {
    const { service } = makeService();

    expect(service.getMaskedConfig()).toEqual({
      host: 'http://env-ollama:11434/api',
      apiKey: expect.stringContaining('*'),
      warmUpModels: true,
    });
  });

  it('persists later host, key, and warm-up edits on the server', async () => {
    const { service, repository, cipher } = makeService();

    await service.updateConfig({
      host: 'https://ollama.com/api/',
      apiKey: 'new-secret',
      warmUpModels: false,
    });

    expect(service.getConfig()).toEqual({
      host: 'https://ollama.com/api',
      apiKey: 'new-secret',
    });
    expect(repository.upsert).toHaveBeenLastCalledWith('ollama', {
      host: 'https://ollama.com/api',
      warmUpModels: false,
      apiKey: 'enc:new-secret',
    });
    expect(cipher.encrypt).toHaveBeenCalledWith('new-secret');
  });

  it('resets the server connection and restores its default warm-up', async () => {
    const { service, repository } = makeService();
    await service.updateConfig({
      host: 'https://ollama.com/api',
      apiKey: 'secret',
      warmUpModels: false,
    });
    repository.upsert.mockClear();

    const reset = await service.resetConfig();

    expect(reset).toEqual({
      host: 'http://env-ollama:11434/api',
      apiKey: expect.stringContaining('*'),
      warmUpModels: true,
    });
    expect(repository.upsert).toHaveBeenLastCalledWith('ollama', {
      warmUpModels: true,
    });
  });

  it('restores explicit warm-up with the encrypted connection', async () => {
    const { service, repository, cipher } = makeService();
    repository.findAll.mockResolvedValue([
      {
        provider: 'ollama',
        values: {
          warmUpModels: false,
          apiKey: 'encrypted-key',
        },
      },
    ]);

    await service.onApplicationBootstrap();

    expect(cipher.decrypt).toHaveBeenCalledWith('encrypted-key');
    expect(service.getConfig().apiKey).toBe('encrypted-key');
    expect(service.getMaskedConfig()).toEqual({
      host: 'http://env-ollama:11434/api',
      apiKey: expect.stringContaining('*'),
      warmUpModels: false,
    });
  });

  it('ignores the legacy sharing flag and drops it on the next write', async () => {
    const { service, repository } = makeService();
    repository.findAll.mockResolvedValue([
      {
        provider: 'ollama',
        values: {
          host: 'https://persisted-ollama/api',
          shareWithMemory: false,
          warmUpModels: true,
        },
      },
    ]);
    await service.onApplicationBootstrap();

    expect(service.getMaskedConfig()).toEqual({
      host: 'https://persisted-ollama/api',
      apiKey: expect.stringContaining('*'),
      warmUpModels: true,
    });

    await service.updateConfig({ warmUpModels: false });

    expect(repository.upsert).toHaveBeenLastCalledWith('ollama', {
      host: 'https://persisted-ollama/api',
      warmUpModels: false,
    });
  });

  it('supports an environment without an API key', () => {
    const { service } = makeService({ apiKey: undefined });

    expect(service.getConfig()).toEqual({
      host: 'http://env-ollama:11434/api',
      apiKey: undefined,
    });
    expect(service.getMaskedConfig().apiKey).toBeUndefined();
  });
});
