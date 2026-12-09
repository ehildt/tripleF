import type { CoreLoggerService } from '@triplef/core-logger';
import { tool } from 'ai';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import type { DomainUnitContext } from '../registry/domain-unit-context.model.js';

import type { ResearchToolProvider } from './research-tool.provider.js';
import { SearchResultAutoFetchService } from './search-result-auto-fetch.service.js';

function createContext(): DomainUnitContext {
  return {
    requestId: 'req-1',
    unitId: 'research-1',
    domain: 'research',
    filters: {},
    model: 'model',
    request: {
      messages: [],
      options: { num_ctx: 4096 },
      stream: false,
      model: 'model',
      keep_alive: '5m',
      think: undefined,
    },
    abortSignal: new AbortController().signal,
    getDate: true,
    inputs: [],
    attachments: [],
    documents: [],
    processedMeta: [],
    buffers: [],
    toolResults: [],
  };
}

function createService() {
  const provider = {
    createTools: vi.fn(),
  } as unknown as ResearchToolProvider;
  const service = new SearchResultAutoFetchService(
    { info: vi.fn(), warn: vi.fn() } as unknown as CoreLoggerService,
    provider,
  );
  return { service, provider };
}

describe('SearchResultAutoFetchService', () => {
  it('emits lifecycle events and returns deterministic page results', async () => {
    const { service, provider } = createService();
    const url = 'https://example.com/article';
    const execute = vi.fn().mockResolvedValue({ url, content: 'Full page' });
    vi.mocked(provider.createTools).mockReturnValue({
      webFetch: tool({
        inputSchema: z.object({ url: z.string() }),
        execute,
      }),
    });
    const events: unknown[] = [];
    const ctx = createContext();

    const result = await service.fetchSearchResultPages({
      ctx,
      executedTools: ['serperWebSearch'],
      toolResults: [
        {
          toolName: 'serperWebSearch',
          result: { results: [{ url, title: 'Example', snippet: 'Snippet' }] },
        },
      ],
      onToolEvent: (event) => events.push(event),
    });

    expect(execute).toHaveBeenCalledWith(
      { url },
      expect.objectContaining({ abortSignal: ctx.abortSignal }),
    );
    expect(events).toEqual([
      expect.objectContaining({ name: 'webFetch', status: 'start' }),
      expect.objectContaining({ name: 'webFetch', status: 'done' }),
    ]);
    expect(result).toEqual([
      { toolName: 'webFetch', result: { url, content: 'Full page' } },
    ]);
  });

  it('warns and continues without a result when page fetching fails', async () => {
    const { service, provider } = createService();
    const execute = vi.fn().mockRejectedValue(new Error('offline'));
    vi.mocked(provider.createTools).mockReturnValue({
      webFetch: tool({
        inputSchema: z.object({ url: z.string() }),
        execute,
      }),
    });

    await expect(
      service.fetchSearchResultPages({
        ctx: createContext(),
        executedTools: ['serperWebSearch'],
        toolResults: [
          {
            toolName: 'serperWebSearch',
            result: { results: [{ url: 'https://example.com' }] },
          },
        ],
      }),
    ).resolves.toEqual([]);
  });

  it('does not construct webFetch when no eligible search was selected', async () => {
    const { service, provider } = createService();

    const result = await service.fetchSearchResultPages({
      ctx: createContext(),
      executedTools: [],
      toolResults: [],
    });

    expect(result).toEqual([]);
    expect(provider.createTools).not.toHaveBeenCalled();
  });
});
