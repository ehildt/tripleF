import { Test } from '@nestjs/testing';
import type { IntentResult } from '@triplef/agent/schemas';
import type { InputMessage } from '@triplef/ai-sdk';
import { CoreLoggerService } from '@triplef/core-logger';
import { tool, type ToolSet } from 'ai';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import type { HarnessContext } from '../context/harness-context.types.js';
import { MandatoryToolCompletionService } from '../execution/mandatory-tool-completion.service.js';
import { ResearchExecutionService } from '../research/research-execution.service.js';
import { ToolModelService } from '../tools/tool-model.service.js';
import { ToolSelectionService } from '../tools/tool-selection.service.js';
import type { ImagePlanPreparation } from '../vision/image-plan-execution.service.types.js';

import { SearchResultAutoFetchService } from './search-result-auto-fetch.service.js';

function createIntent(overrides: Partial<IntentResult> = {}): IntentResult {
  return {
    template: 'article',
    prompt: 'default',
    tools: [],
    getDate: true,
    imageCount: 0,
    videoCount: 0,
    reasoning: '',
    contextSummary: '',
    needsClarification: false,
    language: 'en',
    contentLanguages: [],
    contentCreator: '',
    plan: {},
    ...overrides,
    executionPlan: overrides.executionPlan ?? [],
  };
}

function createContext(
  options: {
    intent?: IntentResult;
    messages?: InputMessage[];
    buffers?: Buffer[];
  } = {},
): HarnessContext {
  const intent = options.intent ?? createIntent();
  return {
    requestId: 'req-1',
    activeDomains: [],
    filters: {},
    model: 'model',
    request: {
      messages: options.messages ?? [
        { role: 'system', content: 'base system prompt' },
        { role: 'user', content: 'find news' },
      ],
      options: { num_ctx: 4096 },
      stream: false,
      model: 'model',
      keep_alive: '5m',
      think: undefined,
    },
    processedMeta: [{ name: 'test.png', type: 'image/png', hash: 'abc' }],
    buffers: options.buffers ?? [],
    stream: false,
    hasNewImages: false,
    abortSignal: new AbortController().signal,
    steps: new Map(),
    outputs: {
      intent,
      toolResults: [],
      selectedPlan: [],
      domainDependencies: [],
      domainSubscriptions: [],
      domainResults: [],
    },
    done: false,
  };
}

function createImages(
  ctx: HarnessContext,
  overrides: Partial<ImagePlanPreparation> = {},
): ImagePlanPreparation {
  return {
    buffers: ctx.buffers,
    processedMeta: ctx.processedMeta,
    availableVariants: [],
    requestedVariants: [],
    ...overrides,
  };
}

function createToolSet(names: readonly string[]): ToolSet {
  return Object.fromEntries(
    names.map((name) => [name, tool({ inputSchema: z.unknown() })]),
  );
}

describe('ResearchExecutionService', () => {
  async function createService() {
    const module = await Test.createTestingModule({
      providers: [
        {
          provide: CoreLoggerService,
          useValue: { info: vi.fn(), warn: vi.fn() },
        },
        ResearchExecutionService,
        {
          provide: ToolSelectionService,
          useValue: {
            selectToolsByName: vi.fn().mockReturnValue({}),
            getAlwaysOnToolNames: vi.fn().mockReturnValue([]),
          },
        },
        {
          provide: ToolModelService,
          useValue: {
            generateWithTools: vi.fn().mockResolvedValue({
              text: '',
              toolResults: [],
              usage: {},
            }),
          },
        },
        {
          provide: MandatoryToolCompletionService,
          useValue: {
            completeMandatoryTools: vi.fn().mockResolvedValue({
              results: [],
              inputTokens: 0,
              outputTokens: 0,
            }),
          },
        },
        {
          provide: SearchResultAutoFetchService,
          useValue: {
            fetchSearchResultPages: vi.fn().mockResolvedValue([]),
          },
        },
      ],
    }).compile();
    return {
      service: module.get(ResearchExecutionService),
      selection: module.get(ToolSelectionService),
      toolModel: module.get(ToolModelService),
      completion: module.get(MandatoryToolCompletionService),
      autoFetch: module.get(SearchResultAutoFetchService),
    };
  }

  it('withholds Obsidian writes and deferred opens from the research wave', async () => {
    const { service, selection, toolModel } = await createService();
    vi.mocked(selection.selectToolsByName).mockImplementation((names) =>
      createToolSet(names),
    );
    vi.mocked(toolModel.generateWithTools).mockResolvedValue({
      text: '',
      toolResults: [{ toolName: 'serperWebSearch', result: { results: [] } }],
      usage: { inputTokens: 20, outputTokens: 10 },
    });
    const intent = createIntent({
      tools: ['serperWebSearch', 'obsidianCreateNote', 'obsidianOpenNote'],
    });
    const ctx = createContext({ intent });

    const result = await service.executeResearch({
      ctx,
      intent,
      images: createImages(ctx),
    });

    expect(selection.selectToolsByName).toHaveBeenCalledWith(
      ['serperWebSearch'],
      undefined,
      undefined,
      [],
      'en',
      expect.objectContaining({ requestId: 'req-1' }),
    );
    expect(
      Object.keys(
        vi.mocked(toolModel.generateWithTools).mock.calls[0][0].tools,
      ),
    ).toEqual(['serperWebSearch']);
    expect(result.toolResults).toEqual([
      { toolName: 'serperWebSearch', result: { results: [] } },
    ]);
    expect(result.inputTokens).toBe(20);
    expect(result.outputTokens).toBe(10);
  });

  it('builds one user turn and a mandatory tool-execution system prompt', async () => {
    const { service, selection, toolModel } = await createService();
    vi.mocked(selection.selectToolsByName).mockImplementation((names) =>
      createToolSet(names),
    );
    const intent = createIntent({ tools: ['serperWebSearch'] });
    const ctx = createContext({
      intent,
      messages: [
        { role: 'system', content: 'base' },
        { role: 'user', content: 'find news on conan' },
      ],
    });

    await service.executeResearch({ ctx, intent, images: createImages(ctx) });

    const call = vi.mocked(toolModel.generateWithTools).mock.calls[0][0];
    const userMessages = call.messages.filter(
      (message) => message.role === 'user',
    );
    expect(userMessages).toHaveLength(1);
    expect(userMessages[0].content).toBe('find news on conan');
    expect(call.messages[0].content).toContain(
      'deterministic tool execution engine',
    );
    expect(call.messages[0].content).toContain(
      'MANDATORY tools you MUST call: serperWebSearch',
    );
  });

  it('includes requested media counts in the tool execution prompt', async () => {
    const { service, selection, toolModel } = await createService();
    vi.mocked(selection.selectToolsByName).mockImplementation((names) =>
      createToolSet(names),
    );
    const intent = createIntent({
      tools: ['serperImageSearch', 'serperVideoSearch'],
      imageCount: 5,
      videoCount: 2,
    });
    const ctx = createContext({ intent });

    await service.executeResearch({ ctx, intent, images: createImages(ctx) });

    const system = vi.mocked(toolModel.generateWithTools).mock.calls[0][0]
      .messages[0].content;
    expect(system).toContain('imageCount: retrieve 5 image(s).');
    expect(system).toContain('videoCount: retrieve 2 video(s).');
  });

  it('attaches prepared images to the latest user message', async () => {
    const { service, selection, toolModel } = await createService();
    vi.mocked(selection.selectToolsByName).mockImplementation((names) =>
      createToolSet(names),
    );
    const intent = createIntent({
      template: 'describe',
      tools: ['serperWebSearch'],
    });
    const ctx = createContext({
      intent,
      buffers: [Buffer.from('resized')],
      messages: [
        { role: 'system', content: 'base' },
        { role: 'user', content: 'describe this' },
      ],
    });

    await service.executeResearch({ ctx, intent, images: createImages(ctx) });

    const call = vi.mocked(toolModel.generateWithTools).mock.calls[0][0];
    expect(call.messages[0].content).toContain('image task');
    expect(call.messages[0].content).toContain(
      'Image attachment(s): 1. test.png',
    );
    expect(call.messages[1].images).toHaveLength(1);
    expect(call.messages[1].content).toBe('describe this');
  });

  it('merges mandatory completion and auto-fetch results with token usage', async () => {
    const { service, selection, toolModel, completion, autoFetch } =
      await createService();
    vi.mocked(selection.selectToolsByName).mockImplementation((names) =>
      createToolSet(names),
    );
    vi.mocked(toolModel.generateWithTools).mockResolvedValue({
      text: '',
      toolResults: [],
      usage: { inputTokens: 10, outputTokens: 5 },
    });
    vi.mocked(completion.completeMandatoryTools).mockResolvedValue({
      results: [{ toolName: 'serperImageSearch', result: { x: 2 } }],
      inputTokens: 7,
      outputTokens: 3,
    });
    vi.mocked(autoFetch.fetchSearchResultPages).mockResolvedValue([
      { toolName: 'webFetch', result: { content: 'page' } },
    ]);
    const intent = createIntent({ tools: ['serperImageSearch'] });
    const ctx = createContext({ intent });

    const result = await service.executeResearch({
      ctx,
      intent,
      images: createImages(ctx),
    });

    expect(result.toolResults).toEqual([
      { toolName: 'serperImageSearch', result: { x: 2 } },
      { toolName: 'webFetch', result: { content: 'page' } },
    ]);
    expect(result.inputTokens).toBe(17);
    expect(result.outputTokens).toBe(8);
  });

  it('uses the chained-tool limit while optional always-on tools may decline', async () => {
    const { service, selection, toolModel } = await createService();
    vi.mocked(selection.getAlwaysOnToolNames).mockReturnValue([
      'encyclopedia-search',
    ]);
    vi.mocked(selection.selectToolsByName).mockImplementation((names) =>
      createToolSet(names),
    );
    const intent = createIntent();
    const ctx = createContext({ intent });

    await service.executeResearch({ ctx, intent, images: createImages(ctx) });

    expect(vi.mocked(toolModel.generateWithTools).mock.calls[0][0]).toEqual(
      expect.objectContaining({ maxSteps: 3, hasMandatoryTools: false }),
    );
  });

  it('returns an empty result without invoking downstream work when no tools resolve', async () => {
    const { service, toolModel, completion, autoFetch } = await createService();
    const intent = createIntent();
    const ctx = createContext({ intent });

    const result = await service.executeResearch({
      ctx,
      intent,
      images: createImages(ctx),
    });

    expect(result).toEqual({
      toolResults: [],
      toolRequestedVariants: [],
      inputTokens: 0,
      outputTokens: 0,
    });
    expect(toolModel.generateWithTools).not.toHaveBeenCalled();
    expect(completion.completeMandatoryTools).not.toHaveBeenCalled();
    expect(autoFetch.fetchSearchResultPages).not.toHaveBeenCalled();
  });
});
