import type { IntentResult } from '@triplef/agent/schemas';
import { describe, expect, it, vi } from 'vitest';

import type { CompiledDomainUnit } from '../../helpers/planning/compile-domain-plan.helper.types.js';
import type { HarnessContext } from '../../services/context/harness-context.types.js';
import { ToolModelService } from '../../services/tools/tool-model.service.js';
import { ToolSelectionService } from '../../services/tools/tool-selection.service.js';
import { RESEARCH_DOMAIN_DEFINITION } from '../research/research.definition.js';

import { DomainWorkerExecutorService } from './domain-worker-executor.service.js';

function createContext(): HarnessContext {
  return {
    requestId: 'request-1',
    activeDomains: ['research'],
    sessionId: 'session-1',
    memoryPartition: 'partition-1',
    memoryCognition: 'cognition-1',
    filters: { conversationId: 'conversation-1' },
    model: 'model',
    request: {
      model: 'model',
      messages: [],
      options: { num_ctx: 4096 },
      stream: false,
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
      intent: {
        language: 'en',
        getDate: true,
      } as IntentResult,
      selectedPlan: [],
      domainDependencies: [],
      domainSubscriptions: [],
      domainResults: [],
      toolResults: [],
    },
    done: false,
  } as HarnessContext;
}

const unit: CompiledDomainUnit = {
  id: 'research-1',
  domain: 'research',
  task: 'Research current Node.js releases',
  dependsOn: [],
  required: true,
  activation: 'classifier',
};

describe('DomainWorkerExecutorService', () => {
  it('uses domain-scoped selection and forwards execution limits to the model', async () => {
    const selectDomainTools = vi.fn(() => ({ webFetch: {} }));
    const generateWithTools = vi.fn(async () => ({
      text: 'model text',
      toolResults: [
        { toolName: 'webFetch', result: { url: 'https://nodejs.org/' } },
      ],
      usage: { inputTokens: 12, outputTokens: 4 },
    }));
    const executor = new DomainWorkerExecutorService(
      { selectDomainTools } as unknown as ToolSelectionService,
      { generateWithTools } as unknown as ToolModelService,
    );

    const result = await executor.execute({
      ctx: createContext(),
      unit,
      definition: RESEARCH_DOMAIN_DEFINITION,
      enabledToolNames: ['webFetch'],
      prompt: 'Research prompt',
    });

    expect(selectDomainTools).toHaveBeenCalledWith({
      definition: RESEARCH_DOMAIN_DEFINITION,
      enabledToolNames: ['webFetch'],
      defaultLang: 'en',
      memoryScope: {
        memoryPartition: 'partition-1',
        memoryCognition: 'cognition-1',
        sessionId: 'session-1',
        conversationId: 'conversation-1',
        requestId: 'request-1',
      },
    });
    expect(generateWithTools).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: [{ role: 'user', content: 'Research prompt' }],
        maxSteps: 3,
        activeTools: ['webFetch'],
        hasMandatoryTools: true,
      }),
    );
    expect(result).toEqual({
      text: 'model text',
      toolResults: [
        { toolName: 'webFetch', result: { url: 'https://nodejs.org/' } },
      ],
      usage: { inputTokens: 12, outputTokens: 4 },
    });
  });

  it('fails before tool selection when interpretation is absent', async () => {
    const selectDomainTools = vi.fn();
    const executor = new DomainWorkerExecutorService(
      { selectDomainTools } as unknown as ToolSelectionService,
      { generateWithTools: vi.fn() } as unknown as ToolModelService,
    );
    const ctx = createContext();
    ctx.outputs.intent = undefined;

    await expect(
      executor.execute({
        ctx,
        unit,
        definition: RESEARCH_DOMAIN_DEFINITION,
        enabledToolNames: ['webFetch'],
        prompt: 'Research prompt',
      }),
    ).rejects.toThrow('Domain execution requires an interpreted intent');
    expect(selectDomainTools).not.toHaveBeenCalled();
  });

  it('rejects a unit handed to the wrong domain worker', async () => {
    const selectDomainTools = vi.fn();
    const executor = new DomainWorkerExecutorService(
      { selectDomainTools } as unknown as ToolSelectionService,
      { generateWithTools: vi.fn() } as unknown as ToolModelService,
    );

    await expect(
      executor.execute({
        ctx: createContext(),
        unit: { ...unit, domain: 'media' },
        definition: RESEARCH_DOMAIN_DEFINITION,
        enabledToolNames: ['webFetch'],
        prompt: 'Research prompt',
      }),
    ).rejects.toThrow(
      'Execution unit research-1 does not belong to domain research',
    );
    expect(selectDomainTools).not.toHaveBeenCalled();
  });

  it('rethrows the original model failure without logging or translation', async () => {
    const failure = { provider: 'failure' };
    const executor = new DomainWorkerExecutorService(
      {
        selectDomainTools: vi.fn(() => ({ webFetch: {} })),
      } as unknown as ToolSelectionService,
      {
        generateWithTools: vi.fn(async () => Promise.reject(failure)),
      } as unknown as ToolModelService,
    );

    await expect(
      executor.execute({
        ctx: createContext(),
        unit,
        definition: RESEARCH_DOMAIN_DEFINITION,
        enabledToolNames: ['webFetch'],
        prompt: 'Research prompt',
      }),
    ).rejects.toBe(failure);
  });
});
