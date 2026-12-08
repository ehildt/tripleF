import { Test } from '@nestjs/testing';
import type { IntentResult } from '@triplef/agent/schemas';
import { CoreLoggerService } from '@triplef/core-logger';
import { tool, type ToolSet } from 'ai';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import type { HarnessContext } from '../context/harness-context.types.js';
import { MandatoryToolCompletionService } from '../execution/mandatory-tool-completion.service.js';
import { ToolModelService } from '../tools/tool-model.service.js';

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

describe('MandatoryToolCompletionService', () => {
  async function createService() {
    const module = await Test.createTestingModule({
      providers: [
        {
          provide: CoreLoggerService,
          useValue: { info: vi.fn(), warn: vi.fn() },
        },
        MandatoryToolCompletionService,
        { provide: ToolModelService, useValue: { generateWithTools: vi.fn() } },
      ],
    }).compile();
    return {
      service: module.get(MandatoryToolCompletionService),
      toolModel: module.get(ToolModelService),
    };
  }

  it('re-invokes the model with only missing mandatory tools and authors no queries itself', async () => {
    const { service, toolModel } = await createService();
    vi.mocked(toolModel.generateWithTools).mockResolvedValue({
      text: '',
      toolResults: [{ toolName: 'serperImageSearch', result: { x: 2 } }],
      usage: { inputTokens: 7, outputTokens: 3 },
    });
    const imageExecute = vi.fn();
    const videoExecute = vi.fn();
    const tools: ToolSet = {
      serperImageSearch: tool({
        inputSchema: z.object({ query: z.string() }),
        execute: imageExecute,
      }),
      serperVideoSearch: tool({
        inputSchema: z.object({ query: z.string() }),
        execute: videoExecute,
      }),
    };
    const ctx = createContext();

    const result = await service.completeMandatoryTools({
      ctx,
      intent: createIntent(['serperImageSearch', 'serperVideoSearch']),
      tools,
      existingResults: [],
      executeMessages: [{ role: 'user', content: 'find media' }],
    });

    const call = vi.mocked(toolModel.generateWithTools).mock.calls[0][0];
    expect(Object.keys(call.tools).sort()).toEqual([
      'serperImageSearch',
      'serperVideoSearch',
    ]);
    expect(call.messages.at(-1)?.content).toContain('COMPLETION REQUIRED');
    expect(result).toEqual({
      results: [{ toolName: 'serperImageSearch', result: { x: 2 } }],
      inputTokens: 7,
      outputTokens: 3,
    });
    expect(imageExecute).not.toHaveBeenCalled();
    expect(videoExecute).not.toHaveBeenCalled();
  });

  it('drops a skipped search tool when the completion pass does not call it', async () => {
    const { service, toolModel } = await createService();
    vi.mocked(toolModel.generateWithTools).mockResolvedValue({
      text: 'I will not call any tools',
      toolResults: [],
      usage: {},
    });
    const execute = vi.fn();
    const tools: ToolSet = {
      serperWebSearch: tool({
        inputSchema: z.object({ query: z.string() }),
        execute,
      }),
    };

    const result = await service.completeMandatoryTools({
      ctx: createContext(),
      intent: createIntent(['serperWebSearch']),
      tools,
      existingResults: [],
      executeMessages: [],
    });

    expect(execute).not.toHaveBeenCalled();
    expect(result.results).toEqual([]);
  });

  it('invokes an EODHD fallback with a parsed ticker and full execution options', async () => {
    const { service, toolModel } = await createService();
    vi.mocked(toolModel.generateWithTools).mockResolvedValue({
      text: '',
      toolResults: [],
      usage: {},
    });
    const execute = vi.fn().mockResolvedValue({ price: 100 });
    const tools: ToolSet = {
      eodhdQuote: tool({
        inputSchema: z.object({ tickers: z.array(z.string()) }),
        execute,
      }),
    };
    const ctx = createContext();

    const result = await service.completeMandatoryTools({
      ctx,
      intent: createIntent(['eodhdQuote']),
      tools,
      existingResults: [
        {
          toolName: 'eodhdSearch',
          result: { results: [{ code: 'NVDA.US' }] },
        },
      ],
      executeMessages: [],
    });

    expect(execute).toHaveBeenCalledWith(
      { tickers: ['NVDA.US'] },
      expect.objectContaining({
        toolCallId: 'missing-req-1-eodhdQuote',
        abortSignal: ctx.abortSignal,
      }),
    );
    expect(result.results).toEqual([
      { toolName: 'eodhdQuote', result: { price: 100 } },
    ]);
  });
});
