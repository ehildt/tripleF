import { Test } from '@nestjs/testing';
import type { IntentResult } from '@triplef/agent/schemas';
import { CoreLoggerService } from '@triplef/core-logger';
import { tool } from 'ai';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import type { HarnessContext } from '../../services/context/harness-context.types.js';
import { ToolSelectionService } from '../../services/tools/tool-selection.service.js';

import { SearchResultAutoFetchService } from './search-result-auto-fetch.service.js';

function createIntent(tools: IntentResult['tools']): IntentResult {
  return {
    template: 'article',
    prompt: 'default',
    tools,
    getDate: true,
    imageCount: 0,
    videoCount: 0,
    reasoning: '',
    contextSummary: '',
    needsClarification: false,
    language: 'en',
    contentLanguages: [],
    contentCreator: '',
    executionPlan: [],
    plan: {},
  };
}

function createContext(): HarnessContext {
  return {
    requestId: 'req-1',
    activeDomains: [],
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
    processedMeta: [],
    buffers: [],
    stream: false,
    hasNewImages: false,
    abortSignal: new AbortController().signal,
    steps: new Map(),
    outputs: {
      toolResults: [],
      selectedPlan: [],
      domainDependencies: [],
      domainSubscriptions: [],
      domainResults: [],
    },
    done: false,
  };
}

describe('SearchResultAutoFetchService', () => {
  async function createService() {
    const module = await Test.createTestingModule({
      providers: [
        {
          provide: CoreLoggerService,
          useValue: { info: vi.fn(), warn: vi.fn() },
        },
        SearchResultAutoFetchService,
        {
          provide: ToolSelectionService,
          useValue: { selectToolsByName: vi.fn() },
        },
      ],
    }).compile();
    return {
      service: module.get(SearchResultAutoFetchService),
      selection: module.get(ToolSelectionService),
    };
  }

  it('emits lifecycle events and returns deterministic page results', async () => {
    const { service, selection } = await createService();
    const url = 'https://example.com/article';
    const execute = vi.fn().mockResolvedValue({ url, content: 'Full page' });
    vi.mocked(selection.selectToolsByName).mockReturnValue({
      webFetch: tool({
        inputSchema: z.object({ url: z.string() }),
        execute,
      }),
    });
    const events: unknown[] = [];
    const ctx = createContext();

    const result = await service.fetchSearchResultPages({
      ctx,
      intent: createIntent(['serperWebSearch']),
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
    const { service, selection } = await createService();
    const execute = vi.fn().mockRejectedValue(new Error('offline'));
    vi.mocked(selection.selectToolsByName).mockReturnValue({
      webFetch: tool({
        inputSchema: z.object({ url: z.string() }),
        execute,
      }),
    });

    await expect(
      service.fetchSearchResultPages({
        ctx: createContext(),
        intent: createIntent(['serperWebSearch']),
        toolResults: [
          {
            toolName: 'serperWebSearch',
            result: { results: [{ url: 'https://example.com' }] },
          },
        ],
      }),
    ).resolves.toEqual([]);
  });

  it('does not select webFetch when no eligible search was selected', async () => {
    const { service, selection } = await createService();

    const result = await service.fetchSearchResultPages({
      ctx: createContext(),
      intent: createIntent([]),
      toolResults: [],
    });

    expect(result).toEqual([]);
    expect(selection.selectToolsByName).not.toHaveBeenCalled();
  });
});
