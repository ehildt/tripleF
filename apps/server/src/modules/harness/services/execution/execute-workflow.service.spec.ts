import { describe, expect, it, vi } from 'vitest';

import type { HarnessContext } from '../context/harness-context.types.js';

import type { DomainUnitDispatchService } from './dispatch/domain-unit-dispatch.service.js';
import type { DurableDomainResultService } from './durable/durable-domain-result.service.js';
import type { DomainUnitExecutionRecord } from './domain-execution-record.model.js';
import type { DomainResultCollectorService } from './domain-result-collector.service.js';
import { ExecuteWorkflowService } from './execute-workflow.service.js';

const EMPTY_RESULT = {
  buffers: [],
  processedMeta: [],
  toolResults: [],
  domainResults: [],
  domainEvents: [],
};

function createServices() {
  const dispatch = {
    ensureEligible: vi.fn().mockResolvedValue({ status: 'skipped' }),
  };
  const results = { restore: vi.fn().mockResolvedValue(new Map()) };
  const collector = { collect: vi.fn().mockReturnValue(EMPTY_RESULT) };
  return {
    service: new ExecuteWorkflowService(
      dispatch as unknown as DomainUnitDispatchService,
      results as unknown as DurableDomainResultService,
      collector as unknown as DomainResultCollectorService,
    ),
    dispatch,
    results,
    collector,
  };
}

function createContext(
  selectedPlan: HarnessContext['outputs']['selectedPlan'] = [],
) {
  return {
    requestId: 'request-1',
    rootJobId: 'root-1',
    childReceipts: [],
    outputs: { selectedPlan },
  } as unknown as HarnessContext;
}

describe('ExecuteWorkflowService', () => {
  it('keeps Assistant-only chat request-local without creating durable child work', async () => {
    const { service, dispatch, results, collector } = createServices();
    const ctx = createContext();

    await expect(service.execute({ ctx })).resolves.toEqual({
      status: 'completed',
      result: EMPTY_RESULT,
    });
    expect(dispatch.ensureEligible).not.toHaveBeenCalled();
    expect(results.restore).toHaveBeenCalledWith({ ctx, receipts: [] });
    expect(collector.collect).toHaveBeenCalledWith({
      ctx,
      records: new Map(),
    });
  });

  it('dispatches selected required work and waits for an unavailable durable result', async () => {
    const { service, dispatch, results, collector } = createServices();
    const unit: HarnessContext['outputs']['selectedPlan'][number] = {
      id: 'research-1',
      domain: 'research',
      task: 'Find current sources',
      dependsOn: [],
      required: true,
      activation: 'classifier',
    };
    const ctx = createContext([unit]);

    await expect(service.execute({ ctx })).resolves.toEqual({
      status: 'waiting',
    });
    expect(dispatch.ensureEligible).toHaveBeenCalledWith({
      requestId: 'request-1',
      rootJobId: 'root-1',
      unitId: 'research-1',
      activation: 'classifier',
    });
    expect(results.restore).toHaveBeenCalledWith({ ctx, receipts: [] });
    expect(collector.collect).not.toHaveBeenCalled();
  });

  it('restores completed selected units before plan-ordered collection', async () => {
    const { service, dispatch, results, collector } = createServices();
    const unit: HarnessContext['outputs']['selectedPlan'][number] = {
      id: 'vision-1',
      domain: 'vision',
      task: 'Inspect the image',
      dependsOn: [],
      required: true,
      activation: 'classifier',
    };
    const ctx = createContext([unit]);
    const record = {
      unit,
      event: { eventId: 'event-1', unitId: 'vision-1' },
      result: { unitId: 'vision-1', status: 'done' },
    } as unknown as DomainUnitExecutionRecord;
    const records = new Map([['vision-1', record]]);
    results.restore.mockResolvedValue(records);
    dispatch.ensureEligible.mockResolvedValue({
      status: 'dispatched',
      childJobId: 'domain-vision',
    });

    const outcome = await service.execute({ ctx });

    expect(outcome).toEqual({ status: 'completed', result: EMPTY_RESULT });
    expect(results.restore).toHaveBeenCalledWith({ ctx, receipts: [] });
    expect(collector.collect).toHaveBeenCalledWith({ ctx, records });
    expect(dispatch.ensureEligible).toHaveBeenCalledTimes(1);
  });
});
