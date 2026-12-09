import { describe, expect, it, vi } from 'vitest';

import type { CompiledDomainUnit } from '../../helpers/planning/compile-domain-plan.helper.types.js';
import type { HarnessContext } from '../context/harness-context.types.js';

import type { DomainUnitExecutionRecord } from './domain-execution-record.model.js';
import type { DomainResultCollectorService } from './domain-result-collector.service.js';
import type { DomainUnitExecutionService } from './domain-unit-execution.service.js';
import { ExecuteWorkflowService } from './execute-workflow.service.js';

function unit(
  id: string,
  activation: 'classifier' | 'subscription' = 'classifier',
): CompiledDomainUnit {
  return {
    id,
    domain: id,
    task: `Run ${id}`,
    dependsOn: [],
    required: activation === 'classifier',
    activation,
  };
}

function createContext(units: CompiledDomainUnit[]): HarnessContext {
  return {
    requestId: 'request-1',
    outputs: {
      selectedPlan: units,
      domainDependencies: [],
      domainSubscriptions: [],
      domainResults: [],
      domainEvents: [],
      toolResults: [],
    },
  } as unknown as HarnessContext;
}

function createRecord(unitId: string): DomainUnitExecutionRecord {
  return {
    result: {
      unitId,
      domain: 'research',
      status: 'done',
      output: { sources: [] },
      outputRef: `request-1/${unitId}/research.result`,
      toolResults: [],
      usage: {},
    },
    event: {
      eventId: `${unitId}-event`,
      requestId: 'request-1',
      unitId,
      domain: 'research',
      outputType: 'research.result',
      schemaVersion: 1,
      outputRef: `request-1/${unitId}/research.result`,
      occurredAt: new Date(0).toISOString(),
    },
  };
}

describe('ExecuteWorkflowService', () => {
  it('executes only explicit required units sequentially and performs one parent merge', async () => {
    const calls: string[] = [];
    const unitExecution = {
      execute: vi.fn(async ({ unit: current, records }) => {
        calls.push(current.id);
        if (current.id === 'memory') {
          expect(records.has('research')).toBe(true);
          expect(records.has('obsidian')).toBe(false);
        }
        return createRecord(current.id);
      }),
    } as unknown as DomainUnitExecutionService;
    const collected = {
      buffers: [],
      processedMeta: [],
      domainResults: [],
      domainEvents: [],
      toolResults: [],
    };
    const collector = {
      collect: vi.fn(() => collected),
    } as unknown as DomainResultCollectorService;
    const service = new ExecuteWorkflowService(unitExecution, collector);
    const ctx = createContext([
      unit('research'),
      unit('obsidian', 'subscription'),
      unit('memory'),
    ]);

    await expect(service.execute({ ctx })).resolves.toBe(collected);
    expect(calls).toEqual(['research', 'memory']);
    expect(collector.collect).toHaveBeenCalledOnce();
  });

  it('preserves the original unit failure and does not merge partial work', async () => {
    const failure = { provider: 'failed' };
    const unitExecution = {
      execute: vi.fn(async () => Promise.reject(failure)),
    } as unknown as DomainUnitExecutionService;
    const collector = {
      collect: vi.fn(),
    } as unknown as DomainResultCollectorService;
    const service = new ExecuteWorkflowService(unitExecution, collector);

    await expect(
      service.execute({ ctx: createContext([unit('research')]) }),
    ).rejects.toBe(failure);
    expect(collector.collect).not.toHaveBeenCalled();
  });
});
