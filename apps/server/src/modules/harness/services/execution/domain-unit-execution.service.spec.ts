import { describe, expect, it, vi } from 'vitest';

import type { DomainRegistryService } from '../../domains/registry/domain-registry.service.js';
import type { DomainWorker } from '../../domains/registry/domain-worker.model.js';
import { RESEARCH_DOMAIN_DEFINITION } from '../../domains/research/research.definition.js';
import type { CompiledDomainUnit } from '../../helpers/planning/compile-domain-plan.helper.types.js';
import type { HarnessContext } from '../context/harness-context.types.js';

import { DomainUnitExecutionService } from './domain-unit-execution.service.js';

const unit: CompiledDomainUnit = {
  id: 'research-1',
  domain: 'research',
  task: 'Research Node.js',
  dependsOn: [],
  required: true,
  activation: 'classifier',
};

function createParent(): HarnessContext {
  return {
    requestId: 'request-1',
    activeDomains: ['research'],
    filters: {},
    model: 'model',
    request: {
      model: 'model',
      messages: [{ role: 'user', content: 'Research Node.js' }],
      stream: false,
      keep_alive: '5m',
      options: { num_ctx: 4096 },
      think: undefined,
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
      intent: undefined,
      selectedPlan: [unit],
      domainDependencies: [],
      domainSubscriptions: [],
      domainResults: [],
      domainEvents: [],
      toolResults: [],
    },
    done: false,
  };
}

function createWorker(result?: unknown, failure?: unknown): DomainWorker {
  return {
    definition: RESEARCH_DOMAIN_DEFINITION,
    resolveAvailability: () => ({ enabled: true, toolNames: ['webFetch'] }),
    execute: vi.fn(async ({ ctx }) => {
      if (failure) throw failure;
      return {
        unitId: ctx.unitId,
        domain: 'research' as const,
        status: 'done' as const,
        outputRef: 'request-1/research-1/research.result',
        output: result ?? { sources: [] },
        toolResults: [],
        usage: { inputTokens: 2, outputTokens: 1 },
      };
    }),
  };
}

function createService(worker: DomainWorker) {
  const registry = {
    resolveWorker: vi.fn(() => worker),
  } as unknown as DomainRegistryService;
  return new DomainUnitExecutionService(registry);
}

describe('DomainUnitExecutionService', () => {
  it('creates a reference-only event and decorates tool events with unit identity', async () => {
    const output = {
      sources: [{ url: 'https://nodejs.org/', title: 'Node.js' }],
    };
    const worker = createWorker(output);
    const service = createService(worker);
    const events: unknown[] = [];

    const record = await service.execute({
      parent: createParent(),
      unit,
      records: new Map(),
      onToolEvent: (event) => events.push(event),
    });

    expect(record.event).toEqual({
      eventId: 'request-1:research-1:research.result:v1',
      requestId: 'request-1',
      unitId: 'research-1',
      domain: 'research',
      outputType: 'research.result',
      schemaVersion: 1,
      outputRef: 'request-1/research-1/research.result',
      occurredAt: expect.any(String),
    });
    expect(record.event).not.toHaveProperty('output');
    const executeParams = vi.mocked(worker.execute).mock.calls[0][0];
    executeParams.onToolEvent?.({
      name: 'webFetch',
      category: 'fetch',
      status: 'start',
    });
    expect(events).toEqual([
      expect.objectContaining({
        unitId: 'research-1',
        domain: 'research',
      }),
    ]);
  });

  it('preserves worker failures by identity', async () => {
    const failure = { provider: 'failed' };
    const service = createService(createWorker(undefined, failure));

    await expect(
      service.execute({
        parent: createParent(),
        unit,
        records: new Map(),
      }),
    ).rejects.toBe(failure);
  });
});
