import { BadGatewayException } from '@nestjs/common';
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
  const memory = { updateOverrides: vi.fn().mockResolvedValue(undefined) };
  const service = new OllamaOverridesService(
    ollamaCfg as never,
    repository as never,
    cipher as never,
    memory as never,
  );
  return { service, repository, cipher, memory };
}

describe('OllamaOverridesService', () => {
  it('enables sharing and warm-up by default for a local installation', () => {
    const { service, memory } = makeService();

    expect(service.getMaskedConfig()).toEqual({
      host: 'http://env-ollama:11434/api',
      apiKey: expect.stringContaining('*'),
      shareWithMemory: true,
      warmUpModels: true,
    });
    expect(memory.updateOverrides).not.toHaveBeenCalled();
  });

  it('restores the default shared configuration to Memory on boot', async () => {
    const { service, memory } = makeService();

    await service.onApplicationBootstrap();

    expect(memory.updateOverrides).toHaveBeenCalledWith(
      'http://env-ollama:11434/api',
      'env-key',
      true,
    );
  });

  it('enables warm-up in both apps whenever sharing is enabled', async () => {
    const { service, repository, memory } = makeService();
    await service.updateConfig({ shareWithMemory: false, warmUpModels: false });
    memory.updateOverrides.mockClear();

    await service.updateConfig({ shareWithMemory: true, warmUpModels: false });

    expect(memory.updateOverrides).toHaveBeenCalledWith(
      'http://env-ollama:11434/api',
      'env-key',
      true,
    );
    expect(service.getMaskedConfig()).toEqual(
      expect.objectContaining({ shareWithMemory: true, warmUpModels: true }),
    );
    expect(repository.upsert).toHaveBeenLastCalledWith('ollama', {
      shareWithMemory: true,
      warmUpModels: true,
    });
  });

  it('synchronizes later host, key, and warm-up edits while sharing', async () => {
    const { service, repository, cipher, memory } = makeService();
    await service.updateConfig({ shareWithMemory: true });
    memory.updateOverrides.mockClear();

    await service.updateConfig({
      host: 'https://ollama.com/api/',
      apiKey: 'new-secret',
      warmUpModels: false,
    });

    expect(memory.updateOverrides).toHaveBeenCalledWith(
      'https://ollama.com/api',
      'new-secret',
      false,
    );
    expect(repository.upsert).toHaveBeenLastCalledWith('ollama', {
      host: 'https://ollama.com/api',
      shareWithMemory: true,
      warmUpModels: false,
      apiKey: 'enc:new-secret',
    });
    expect(cipher.encrypt).toHaveBeenCalledWith('new-secret');
  });

  it('leaves the server unchanged when enabling synchronization fails', async () => {
    const { service, repository, memory } = makeService();
    await service.updateConfig({ shareWithMemory: false, warmUpModels: false });
    memory.updateOverrides.mockRejectedValue(new BadGatewayException());
    repository.upsert.mockClear();

    await expect(
      service.updateConfig({ shareWithMemory: true }),
    ).rejects.toBeInstanceOf(BadGatewayException);

    expect(service.getConfig().host).toBe('http://env-ollama:11434/api');
    expect(service.getMaskedConfig()).toEqual(
      expect.objectContaining({ shareWithMemory: false, warmUpModels: false }),
    );
    expect(repository.upsert).not.toHaveBeenCalled();
  });

  it('stops synchronization without clearing memory or warm-up when disabled', async () => {
    const { service, memory } = makeService();
    await service.updateConfig({ shareWithMemory: true });
    memory.updateOverrides.mockClear();

    await service.updateConfig({ shareWithMemory: false });

    expect(memory.updateOverrides).not.toHaveBeenCalled();
    expect(service.getMaskedConfig()).toEqual(
      expect.objectContaining({ shareWithMemory: false, warmUpModels: true }),
    );
  });

  it('resets both connections and warm-up to the shared defaults', async () => {
    const { service, repository, memory } = makeService();
    await service.updateConfig({
      host: 'https://ollama.com/api',
      apiKey: 'secret',
      shareWithMemory: true,
    });
    await service.updateConfig({ warmUpModels: false });
    memory.updateOverrides.mockClear();

    const reset = await service.resetConfig();

    expect(memory.updateOverrides).toHaveBeenCalledWith(
      'http://env-ollama:11434/api',
      'env-key',
      true,
    );
    expect(reset).toEqual({
      host: 'http://env-ollama:11434/api',
      apiKey: expect.stringContaining('*'),
      shareWithMemory: true,
      warmUpModels: true,
    });
    expect(repository.upsert).toHaveBeenLastCalledWith('ollama', {
      shareWithMemory: true,
      warmUpModels: true,
    });
  });

  it('passes an absent server key through for explicit memory clearing', async () => {
    const { service, memory } = makeService({ apiKey: undefined });

    await service.updateConfig({ shareWithMemory: true });

    expect(memory.updateOverrides).toHaveBeenCalledWith(
      'http://env-ollama:11434/api',
      undefined,
      true,
    );
  });

  it('restores explicit warm-up and sharing values with the encrypted connection', async () => {
    const { service, repository, cipher, memory } = makeService();
    repository.findAll.mockResolvedValue([
      {
        provider: 'ollama',
        values: {
          shareWithMemory: true,
          warmUpModels: false,
          apiKey: 'encrypted-key',
        },
      },
    ]);

    await service.onApplicationBootstrap();

    expect(cipher.decrypt).toHaveBeenCalledWith('encrypted-key');
    expect(service.getConfig().apiKey).toBe('encrypted-key');
    expect(service.getMaskedConfig()).toEqual(
      expect.objectContaining({ shareWithMemory: true, warmUpModels: false }),
    );
    expect(memory.updateOverrides).toHaveBeenCalledWith(
      'http://env-ollama:11434/api',
      'encrypted-key',
      false,
    );
  });

  it('restores an explicit sharing opt-out without contacting Memory', async () => {
    const { service, repository, memory } = makeService();
    repository.findAll.mockResolvedValue([
      {
        provider: 'ollama',
        values: { shareWithMemory: false, warmUpModels: true },
      },
    ]);

    await service.onApplicationBootstrap();

    expect(memory.updateOverrides).not.toHaveBeenCalled();
    expect(service.getMaskedConfig()).toEqual(
      expect.objectContaining({ shareWithMemory: false, warmUpModels: true }),
    );
  });
});
