import { Test } from '@nestjs/testing';
import type { IntentResult } from '@triplef/agent/schemas';
import { describe, expect, it, vi } from 'vitest';

import { ObsidianCurationService } from '../../domains/obsidian/obsidian-curation.service.js';
import { SearchResultAutoFetchService } from '../../domains/research/search-result-auto-fetch.service.js';
import { ImagePlanExecutionService } from '../../domains/vision/image-plan-execution.service.js';
import type { ImagePlanPreparation } from '../../domains/vision/image-plan-execution.service.types.js';
import type { HarnessContext } from '../context/harness-context.types.js';

import { ExecuteWorkflowService } from './execute-workflow.service.js';
import { LegacyToolExecutionService } from './legacy-tool-execution.service.js';

function createIntent(): IntentResult {
  return {
    template: 'article',
    prompt: 'default',
    tools: ['serperWebSearch'],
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
    processedMeta: [{ name: 'original.png', type: 'image/png', hash: 'abc' }],
    buffers: [Buffer.from('original')],
    stream: false,
    hasNewImages: true,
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

describe('ExecuteWorkflowService', () => {
  async function createService() {
    const module = await Test.createTestingModule({
      providers: [
        ExecuteWorkflowService,
        {
          provide: ImagePlanExecutionService,
          useValue: {
            prepareImages: vi.fn(),
            generateRequestedVariants: vi.fn(),
          },
        },
        {
          provide: LegacyToolExecutionService,
          useValue: { execute: vi.fn() },
        },
        {
          provide: SearchResultAutoFetchService,
          useValue: { fetchSearchResultPages: vi.fn().mockResolvedValue([]) },
        },
        {
          provide: ObsidianCurationService,
          useValue: { curateVault: vi.fn() },
        },
      ],
    }).compile();
    return {
      service: module.get(ExecuteWorkflowService),
      images: module.get(ImagePlanExecutionService),
      execution: module.get(LegacyToolExecutionService),
      autoFetch: module.get(SearchResultAutoFetchService),
      curation: module.get(ObsidianCurationService),
    };
  }

  it('sequences the domain services and composes their complete output', async () => {
    const { service, images, execution, autoFetch, curation } =
      await createService();
    const ctx = createContext();
    const intent = createIntent();
    const preparation: ImagePlanPreparation = {
      buffers: ctx.buffers,
      processedMeta: ctx.processedMeta,
      availableVariants: ['grayscale'],
      requestedVariants: [],
    };
    const researchResults = [
      { toolName: 'serperWebSearch', result: { results: [] } },
    ];
    const autoFetchResults = [
      { toolName: 'webFetch', result: { content: 'page' } },
    ];
    const curationResults = [
      { toolName: 'obsidianCreateNote', result: { created: true } },
    ];
    vi.mocked(images.prepareImages).mockResolvedValue(preparation);
    vi.mocked(execution.execute).mockResolvedValue({
      toolResults: researchResults,
      toolRequestedVariants: ['grayscale'],
      inputTokens: 10,
      outputTokens: 5,
    });
    vi.mocked(autoFetch.fetchSearchResultPages).mockResolvedValue(
      autoFetchResults,
    );
    vi.mocked(curation.curateVault).mockResolvedValue({
      toolResults: curationResults,
      inputTokens: 7,
      outputTokens: 3,
      clarification: 'Which note?',
      workingNotePath: 'tripleF/Note.md',
      conversationFolder: 'tripleF/Note - conversation-123',
    });
    vi.mocked(images.generateRequestedVariants).mockResolvedValue({
      buffers: [...ctx.buffers, Buffer.from('grayscale')],
      processedMeta: [
        ...ctx.processedMeta,
        {
          name: 'grayscale.png',
          type: 'image/png',
          hash: 'gray',
          variant: 'grayscale',
        },
      ],
    });
    const onToolEvent = vi.fn();
    const onChartData = vi.fn();

    const result = await service.execute({
      ctx,
      intent,
      onToolEvent,
      onChartData,
    });

    expect(images.prepareImages).toHaveBeenCalledWith({ ctx, intent });
    expect(execution.execute).toHaveBeenCalledWith({
      ctx,
      intent,
      images: preparation,
      onToolEvent,
      onChartData,
    });
    expect(autoFetch.fetchSearchResultPages).toHaveBeenCalledWith({
      ctx,
      intent,
      toolResults: researchResults,
      onToolEvent,
    });
    expect(curation.curateVault).toHaveBeenCalledWith({
      ctx,
      intent,
      researchResults: [...researchResults, ...autoFetchResults],
      onToolEvent,
    });
    expect(images.generateRequestedVariants).toHaveBeenCalledWith({
      ctx,
      preparation,
      toolRequestedVariants: ['grayscale'],
    });
    expect(
      vi.mocked(images.prepareImages).mock.invocationCallOrder[0],
    ).toBeLessThan(vi.mocked(execution.execute).mock.invocationCallOrder[0]);
    expect(
      vi.mocked(execution.execute).mock.invocationCallOrder[0],
    ).toBeLessThan(
      vi.mocked(autoFetch.fetchSearchResultPages).mock.invocationCallOrder[0],
    );
    expect(
      vi.mocked(autoFetch.fetchSearchResultPages).mock.invocationCallOrder[0],
    ).toBeLessThan(vi.mocked(curation.curateVault).mock.invocationCallOrder[0]);
    expect(
      vi.mocked(curation.curateVault).mock.invocationCallOrder[0],
    ).toBeLessThan(
      vi.mocked(images.generateRequestedVariants).mock.invocationCallOrder[0],
    );
    expect(result).toEqual({
      buffers: [Buffer.from('original'), Buffer.from('grayscale')],
      processedMeta: [
        { name: 'original.png', type: 'image/png', hash: 'abc' },
        {
          name: 'grayscale.png',
          type: 'image/png',
          hash: 'gray',
          variant: 'grayscale',
        },
      ],
      toolResults: [
        ...researchResults,
        ...autoFetchResults,
        ...curationResults,
      ],
      inputTokens: 17,
      outputTokens: 8,
      obsidianWorkingNotePath: 'tripleF/Note.md',
      obsidianConversationFolder: 'tripleF/Note - conversation-123',
      obsidianClarification: 'Which note?',
    });
  });

  it('omits token usage when no model call reported usage', async () => {
    const { service, images, execution, curation } = await createService();
    const ctx = createContext();
    const preparation: ImagePlanPreparation = {
      buffers: [],
      processedMeta: [],
      availableVariants: [],
      requestedVariants: [],
    };
    vi.mocked(images.prepareImages).mockResolvedValue(preparation);
    vi.mocked(execution.execute).mockResolvedValue({
      toolResults: [],
      toolRequestedVariants: [],
      inputTokens: 0,
      outputTokens: 0,
    });
    vi.mocked(curation.curateVault).mockResolvedValue({
      toolResults: [],
      inputTokens: 0,
      outputTokens: 0,
    });
    vi.mocked(images.generateRequestedVariants).mockResolvedValue({
      buffers: [],
      processedMeta: [],
    });

    const result = await service.execute({ ctx, intent: createIntent() });

    expect(result.inputTokens).toBeUndefined();
    expect(result.outputTokens).toBeUndefined();
  });
});
