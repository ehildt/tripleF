import type { ToolSet } from 'ai';
import { describe, expect, it, vi } from 'vitest';

import type { CompiledDomainUnit } from '../../helpers/planning/compile-domain-plan.helper.types.js';
import { ToolModelService } from '../../services/tools/tool-model.service.js';
import { RESEARCH_DOMAIN_DEFINITION } from '../research/research.definition.js';

import type { DomainUnitContext } from './domain-unit-context.model.js';
import { DomainWorkerExecutorService } from './domain-worker-executor.service.js';

function createContext(): DomainUnitContext {
  return {
    requestId: 'request-1',
    unitId: 'research-1',
    domain: 'research',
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
    abortSignal: new AbortController().signal,
    language: 'en',
    getDate: false,
    inputs: [],
    attachments: [],
    documents: [],
    buffers: [],
    processedMeta: [],
    toolResults: [],
  };
}

const unit: CompiledDomainUnit = {
  id: 'research-1',
  domain: 'research',
  task: 'Research current Node.js releases',
  dependsOn: [],
  required: true,
  activation: 'classifier',
};

function createTools(): ToolSet {
  return { webFetch: { execute: vi.fn() } } as unknown as ToolSet;
}

describe('DomainWorkerExecutorService', () => {
  it('forwards domain-owned tools and execution limits to the model', async () => {
    const generateWithTools = vi.fn(async () => ({
      text: 'model text',
      toolResults: [
        { toolName: 'webFetch', result: { url: 'https://nodejs.org/' } },
      ],
      usage: { inputTokens: 12, outputTokens: 4 },
    }));
    const executor = new DomainWorkerExecutorService({
      generateWithTools,
    } as unknown as ToolModelService);

    const result = await executor.execute({
      ctx: createContext(),
      unit,
      definition: RESEARCH_DOMAIN_DEFINITION,
      tools: createTools(),
      prompt: 'Research prompt',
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

  it('rejects an undeclared foreign tool before the model call', async () => {
    const generateWithTools = vi.fn();
    const executor = new DomainWorkerExecutorService({
      generateWithTools,
    } as unknown as ToolModelService);

    await expect(
      executor.execute({
        ctx: createContext(),
        unit,
        definition: RESEARCH_DOMAIN_DEFINITION,
        tools: { obsidianDeleteNote: {} } as unknown as ToolSet,
        prompt: 'Research prompt',
      }),
    ).rejects.toThrow(
      'Tool "obsidianDeleteNote" is not declared for domain "research"',
    );
    expect(generateWithTools).not.toHaveBeenCalled();
  });

  it('rejects a unit handed to the wrong domain worker', async () => {
    const generateWithTools = vi.fn();
    const executor = new DomainWorkerExecutorService({
      generateWithTools,
    } as unknown as ToolModelService);

    await expect(
      executor.execute({
        ctx: createContext(),
        unit: { ...unit, domain: 'media' },
        definition: RESEARCH_DOMAIN_DEFINITION,
        tools: createTools(),
        prompt: 'Research prompt',
      }),
    ).rejects.toThrow(
      'Execution unit research-1 does not belong to domain research',
    );
    expect(generateWithTools).not.toHaveBeenCalled();
  });

  it('rethrows the original model failure without translation', async () => {
    const failure = { provider: 'failure' };
    const executor = new DomainWorkerExecutorService({
      generateWithTools: vi.fn(async () => Promise.reject(failure)),
    } as unknown as ToolModelService);

    await expect(
      executor.execute({
        ctx: createContext(),
        unit,
        definition: RESEARCH_DOMAIN_DEFINITION,
        tools: createTools(),
        prompt: 'Research prompt',
      }),
    ).rejects.toBe(failure);
  });
});
