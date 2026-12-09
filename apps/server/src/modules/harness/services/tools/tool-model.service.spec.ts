import { Test } from '@nestjs/testing';
import { AiSdkService } from '@triplef/ai-sdk';
import { CoreLoggerService } from '@triplef/core-logger';
import { ToolChoiceViolationError } from 'ai';
import { describe, expect, it, vi } from 'vitest';

import { OllamaConfigService } from '../../../ollama/configs/ollama-config.service.js';
import type { HarnessContext } from '../context/harness-context.types.js';
import { ToolModelService } from '../tools/tool-model.service.js';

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
      think: 'low',
    },
    processedMeta: [],
    buffers: [],
    documentOriginals: [],
    visionTasks: [],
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
      domainEvents: [],
    },
    done: false,
  };
}

describe('ToolModelService', () => {
  async function createService() {
    const module = await Test.createTestingModule({
      providers: [
        {
          provide: CoreLoggerService,
          useValue: { info: vi.fn(), warn: vi.fn() },
        },
        ToolModelService,
        {
          provide: AiSdkService,
          useValue: { generateWithTools: vi.fn() },
        },
        {
          provide: OllamaConfigService,
          useValue: { config: { keepAlive: '5m' } },
        },
      ],
    }).compile();
    return {
      service: module.get(ToolModelService),
      aiSdk: module.get(AiSdkService),
    };
  }

  it('uses automatic tool choice when no classifier-selected tool is mandatory', async () => {
    const { service, aiSdk } = await createService();
    vi.mocked(aiSdk.generateWithTools).mockResolvedValue({
      text: '',
      toolResults: [],
      usage: { inputTokens: 2, outputTokens: 1 },
    });
    const ctx = createContext();

    const result = await service.generateWithTools({
      ctx,
      messages: [],
      tools: {},
      hasMandatoryTools: false,
      logStep: 'execute',
    });

    expect(aiSdk.generateWithTools).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'model',
        toolChoice: 'auto',
        abortSignal: ctx.abortSignal,
      }),
    );
    expect(result.usage).toEqual({ inputTokens: 2, outputTokens: 1 });
  });

  it('leaves required tool choice enforced for mandatory tools', async () => {
    const { service, aiSdk } = await createService();
    vi.mocked(aiSdk.generateWithTools).mockResolvedValue({
      text: '',
      toolResults: [],
    });

    await service.generateWithTools({
      ctx: createContext(),
      messages: [],
      tools: {},
      hasMandatoryTools: true,
      logStep: 'execute',
    });

    expect(
      vi.mocked(aiSdk.generateWithTools).mock.calls[0][0],
    ).not.toHaveProperty('toolChoice');
  });

  it('continues with an empty result when the model declines a required call', async () => {
    const { service, aiSdk } = await createService();
    vi.mocked(aiSdk.generateWithTools).mockRejectedValue(
      new ToolChoiceViolationError({
        toolChoice: { type: 'required' },
        finishReason: 'stop',
        provider: 'ollama',
        modelId: 'model',
        content: [],
      }),
    );

    await expect(
      service.generateWithTools({
        ctx: createContext(),
        messages: [],
        tools: {},
        hasMandatoryTools: true,
        logStep: 'obsidian',
      }),
    ).resolves.toEqual({ text: '', toolResults: [], usage: undefined });
  });

  it('forwards the AI SDK active-tool and sequential-concurrency options', async () => {
    const { service, aiSdk } = await createService();
    vi.mocked(aiSdk.generateWithTools).mockResolvedValue({
      text: '',
      toolResults: [],
    });

    await service.generateWithTools({
      ctx: createContext(),
      messages: [],
      tools: {},
      maxSteps: 3,
      activeTools: ['serperWebSearch'],
      toolCallConcurrency: 1,
      hasMandatoryTools: true,
      logStep: 'execute',
    });

    expect(aiSdk.generateWithTools).toHaveBeenCalledWith(
      expect.objectContaining({
        maxSteps: 3,
        activeTools: ['serperWebSearch'],
        toolCallConcurrency: 1,
      }),
    );
  });
});
