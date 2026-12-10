import { type Job, UnrecoverableError } from 'bullmq';
import { describe, expect, it, vi } from 'vitest';

import type { HarnessDomainRun } from '../../../../../generated/prisma/client.js';
import type { HarnessContext } from '../../context/harness-context.types.js';
import type { DurableParentContextService } from '../../parent-request/durable-parent-context.service.js';
import type { OutputPublicationService } from '../../publication/output-publication.service.js';
import type { PublicationRecoveryService } from '../../publication/publication-recovery.service.js';
import type { RunLifecycleRepository } from '../../runs/lifecycle/run-lifecycle.repository.js';
import type { DomainUnitExecutionRepository } from '../../runs/units/domain-unit-execution.repository.js';
import type { DomainExecutionEventService } from '../domain-execution-event.service.js';
import type { DomainUnitExecutionService } from '../domain-unit-execution.service.js';
import type { DurableDomainResultService } from '../durable/durable-domain-result.service.js';
import { createDomainUnitChildReceipt } from '../durable/helpers/create-domain-unit-child-receipt.helper.js';
import { createDomainUnitExecutionSnapshot } from '../durable/helpers/create-domain-unit-execution-snapshot.helper.js';
import { createDomainUnitExecutionRecordFixture } from '../durable/test-fixtures/create-domain-unit-execution-record.fixture.js';

import { DomainUnitJobExecutionService } from './domain-unit-job-execution.service.js';

function createJob(overrides: Record<string, unknown> = {}): Job<unknown> {
  return {
    id: 'child-1',
    attemptsMade: 0,
    attemptsStarted: 1,
    opts: { attempts: 3 },
    data: {
      kind: 'domain-unit',
      requestId: 'req-1',
      rootJobId: 'root-1',
      unitId: 'vision-1',
      attempt: 1,
    },
    ...overrides,
  } as unknown as Job<unknown>;
}

function createServices() {
  const run = {
    requestId: 'req-1',
    rootJobId: 'root-1',
    attempt: 1,
  } as HarnessDomainRun;
  const ctx = {
    requestId: 'req-1',
    sessionId: 'session-1',
    filters: { conversationId: 'conversation-1' },
    outputs: {
      selectedPlan: [
        {
          id: 'vision-1',
          domain: 'vision',
          task: 'Inspect the image',
          dependsOn: [],
          required: true,
          activation: 'classifier',
        },
      ],
    },
  } as unknown as HarnessContext;
  const record = createDomainUnitExecutionRecordFixture();
  const runs = { findRun: vi.fn().mockResolvedValue(run) };
  const executionState = {
    begin: vi.fn().mockResolvedValue({ state: 'running' }),
    fail: vi.fn().mockResolvedValue(true),
    cancel: vi.fn().mockResolvedValue(true),
  };
  const parentContext = { restore: vi.fn().mockResolvedValue(ctx) };
  const durableResults = { restore: vi.fn().mockResolvedValue(new Map()) };
  const unitExecution = { execute: vi.fn().mockResolvedValue(record) };
  const publication = { publishUnitCompletion: vi.fn().mockResolvedValue({}) };
  const recovery = { reconcile: vi.fn().mockResolvedValue(undefined) };
  const events = {
    emitTool: vi.fn().mockResolvedValue(undefined),
    emitChart: vi.fn().mockResolvedValue(undefined),
  };
  const service = new DomainUnitJobExecutionService(
    runs as unknown as RunLifecycleRepository,
    executionState as unknown as DomainUnitExecutionRepository,
    parentContext as unknown as DurableParentContextService,
    durableResults as unknown as DurableDomainResultService,
    unitExecution as unknown as DomainUnitExecutionService,
    publication as unknown as OutputPublicationService,
    recovery as unknown as PublicationRecoveryService,
    events as unknown as DomainExecutionEventService,
  );
  return {
    service,
    run,
    ctx,
    record,
    runs,
    executionState,
    parentContext,
    durableResults,
    unitExecution,
    publication,
    recovery,
    events,
  };
}

describe('DomainUnitJobExecutionService', () => {
  it('executes, atomically publishes, reconciles, and returns a compact receipt', async () => {
    const {
      service,
      record,
      executionState,
      parentContext,
      durableResults,
      unitExecution,
      publication,
      recovery,
      events,
    } = createServices();
    const job = createJob();

    const receipt = await service.execute(job);

    expect(executionState.begin).toHaveBeenCalledWith({
      requestId: 'req-1',
      rootJobId: 'root-1',
      attempt: 1,
      unitId: 'vision-1',
      childJobId: 'child-1',
      executionAttempt: 1,
    });
    expect(durableResults.restore).toHaveBeenCalledWith({
      ctx: expect.any(Object),
    });
    const execution = vi.mocked(unitExecution.execute).mock.calls[0][0];
    execution.onToolEvent?.({
      name: 'pproc',
      category: 'variants',
      status: 'done',
    });
    execution.onChartData?.('pproc', { series: [] });
    expect(events.emitTool).toHaveBeenCalled();
    expect(events.emitChart).toHaveBeenCalled();
    expect(publication.publishUnitCompletion).toHaveBeenCalledWith({
      record,
      rootJobId: 'root-1',
      attempt: 1,
      executionAttempt: 1,
      sessionId: 'session-1',
      conversationId: 'conversation-1',
    });
    expect(recovery.reconcile).toHaveBeenCalledWith('commit');
    expect(
      vi.mocked(publication.publishUnitCompletion).mock.invocationCallOrder[0],
    ).toBeLessThan(vi.mocked(recovery.reconcile).mock.invocationCallOrder[0]);
    expect(receipt).toEqual(
      createDomainUnitChildReceipt({
        requestId: 'req-1',
        rootJobId: 'root-1',
        record,
      }),
    );
    expect(receipt).not.toHaveProperty('output');
    expect(parentContext.restore).toHaveBeenCalledWith({
      run: expect.objectContaining({ rootJobId: 'root-1' }),
    });
  });

  it('uses the active-delivery counter for a stalled redelivery', async () => {
    const { service, executionState } = createServices();

    await service.execute(createJob({ attemptsMade: 0, attemptsStarted: 2 }));

    expect(executionState.begin).toHaveBeenCalledWith(
      expect.objectContaining({ executionAttempt: 2 }),
    );
  });

  it('replays a completed child read-only and still reconciles pending output', async () => {
    const {
      service,
      record,
      executionState,
      parentContext,
      unitExecution,
      publication,
      recovery,
    } = createServices();
    const snapshot = createDomainUnitExecutionSnapshot(record);
    executionState.begin.mockResolvedValue({
      state: 'done',
      executionResult: snapshot,
    });

    const receipt = await service.execute(createJob());

    expect(receipt.eventId).toBe(record.event.eventId);
    expect(recovery.reconcile).toHaveBeenCalledWith('commit');
    expect(parentContext.restore).not.toHaveBeenCalled();
    expect(unitExecution.execute).not.toHaveBeenCalled();
    expect(publication.publishUnitCompletion).not.toHaveBeenCalled();
  });

  it('rejects a stale root before execution fencing', async () => {
    const { service, runs, executionState } = createServices();
    runs.findRun.mockResolvedValue({
      requestId: 'req-1',
      rootJobId: 'another-root',
      attempt: 1,
    });

    await expect(service.execute(createJob())).rejects.toThrow(
      'Harness domain child is stale',
    );
    expect(executionState.begin).not.toHaveBeenCalled();
  });

  it('rejects a previous root attempt before execution fencing', async () => {
    const { service, runs, executionState } = createServices();
    runs.findRun.mockResolvedValue({
      requestId: 'req-1',
      rootJobId: 'root-1',
      attempt: 2,
    });

    await expect(service.execute(createJob())).rejects.toThrow(
      'Harness domain child is stale',
    );
    expect(executionState.begin).not.toHaveBeenCalled();
  });

  it('rejects a durably cancelled child before claiming execution', async () => {
    const { service, runs, executionState, unitExecution } = createServices();
    runs.findRun.mockResolvedValue({
      requestId: 'req-1',
      rootJobId: 'root-1',
      attempt: 1,
      cancelRequestedAt: new Date(),
    });

    await expect(service.execute(createJob())).rejects.toBeInstanceOf(
      UnrecoverableError,
    );
    expect(executionState.begin).not.toHaveBeenCalled();
    expect(unitExecution.execute).not.toHaveBeenCalled();
  });

  it('adds domain identity to worker failures while preserving their cause', async () => {
    const { service, unitExecution, publication } = createServices();
    const error = new Error('provider unavailable');
    unitExecution.execute.mockRejectedValueOnce(error);

    await expect(service.execute(createJob())).rejects.toMatchObject({
      message: 'vision unit vision-1: provider unavailable',
      cause: error,
    });
    expect(publication.publishUnitCompletion).not.toHaveBeenCalled();
  });

  it('preserves unrelated permanent domain failures', async () => {
    const { service, unitExecution } = createServices();
    const error = new UnrecoverableError('invalid provider response');
    unitExecution.execute.mockRejectedValueOnce(error);

    await expect(service.execute(createJob())).rejects.toBe(error);
  });

  it('propagates the worker signal and prevents post-cancel publication', async () => {
    const { service, unitExecution, publication, ctx } = createServices();
    const worker = new AbortController();
    unitExecution.execute.mockImplementationOnce(async () => {
      expect(ctx.abortSignal).toBe(worker.signal);
      worker.abort(new Error('user-cancelled'));
      return createDomainUnitExecutionRecordFixture();
    });

    await expect(
      service.execute(createJob(), worker.signal),
    ).rejects.toBeInstanceOf(UnrecoverableError);
    expect(publication.publishUnitCompletion).not.toHaveBeenCalled();
  });

  it('persists permanent cancellation before the ordinary retry limit', async () => {
    const { service, executionState } = createServices();
    const job = createJob({
      attemptsMade: 1,
      failedReason: 'user-cancelled',
    });

    await service.onFailed(job);

    expect(executionState.cancel).toHaveBeenCalledWith({
      requestId: 'req-1',
      rootJobId: 'root-1',
      attempt: 1,
      unitId: 'vision-1',
      childJobId: 'child-1',
      executionAttempt: 1,
    });
    expect(executionState.fail).not.toHaveBeenCalled();
  });

  it('persists permanent domain failure before the ordinary retry limit', async () => {
    const { service, executionState } = createServices();
    const job = createJob({
      attemptsMade: 1,
      failedReason: 'invalid provider response',
    });

    await service.onFailed(job, true);

    expect(executionState.fail).toHaveBeenCalledWith({
      requestId: 'req-1',
      rootJobId: 'root-1',
      unitId: 'vision-1',
      attempt: 1,
      childJobId: 'child-1',
      executionAttempt: 1,
      error: 'invalid provider response',
    });
    expect(executionState.cancel).not.toHaveBeenCalled();
  });

  it('records only an exhausted child failure with the actual active delivery', async () => {
    const { service, executionState } = createServices();
    const retrying = createJob({ attemptsMade: 1, failedReason: 'temporary' });
    await service.onFailed(retrying);
    expect(executionState.fail).not.toHaveBeenCalled();

    const exhausted = createJob({
      attemptsMade: 3,
      attemptsStarted: 4,
      failedReason: 'provider unavailable',
    });
    await service.onFailed(exhausted);
    expect(executionState.fail).toHaveBeenCalledWith({
      requestId: 'req-1',
      rootJobId: 'root-1',
      unitId: 'vision-1',
      attempt: 1,
      childJobId: 'child-1',
      executionAttempt: 4,
      error: 'provider unavailable',
    });
  });
});
