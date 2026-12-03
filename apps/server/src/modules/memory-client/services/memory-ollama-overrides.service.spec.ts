import { BadGatewayException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import { MemoryOllamaOverridesService } from './memory-ollama-overrides.service.js';

function makeService() {
  const transport = {
    baseUrl: 'http://memory:3400/api/v1',
    request: vi.fn().mockResolvedValue({}),
  };
  const service = new MemoryOllamaOverridesService(transport as never);
  return { service, transport };
}

describe('MemoryOllamaOverridesService', () => {
  it('writes the complete effective connection to memory', async () => {
    const { service, transport } = makeService();

    await service.updateOverrides('https://ollama.com/api', 'secret', true);

    expect(transport.request).toHaveBeenCalledWith(
      'http://memory:3400/api/v1/ollama-overrides',
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          host: 'https://ollama.com/api',
          apiKey: 'secret',
          warmUpModels: true,
        }),
      },
    );
  });

  it('uses an explicit null key to disable memory authentication', async () => {
    const { service, transport } = makeService();

    await service.updateOverrides('http://ollama:11434/api', undefined, true);

    expect(transport.request).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        body: JSON.stringify({
          host: 'http://ollama:11434/api',
          apiKey: null,
          warmUpModels: true,
        }),
      }),
    );
  });

  it('surfaces an upstream failure as a bad gateway', async () => {
    const { service, transport } = makeService();
    transport.request.mockRejectedValue(new Error('memory offline'));

    await expect(
      service.updateOverrides('http://ollama:11434/api', undefined, false),
    ).rejects.toBeInstanceOf(BadGatewayException);
  });
});
