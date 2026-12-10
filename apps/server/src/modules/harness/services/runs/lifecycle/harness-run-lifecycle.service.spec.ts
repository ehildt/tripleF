import type { CoreLoggerService } from '@triplef/core-logger';
import type { Job } from 'bullmq';
import { describe, expect, it, vi } from 'vitest';

import type { HarnessDomainRun } from '../../../../../generated/prisma/client.js';
import type { DlqEventsService } from '../../../../dead-letter/services/dlq-events.service.js';
import type { ApplicationFailureRegistryService } from '../../../../dead-letter/services/lifecycle/application-failure-registry.service.js';
import type { FinalFailureService } from '../../../../dead-letter/services/lifecycle/final-failure.service.js';
import type { LifecycleService } from '../../../../dead-letter/services/lifecycle/lifecycle.service.js';
import type { HarnessContext } from '../../context/harness-context.types.js';
import type { HarnessChatStreamingService } from '../../response/harness-chat-streaming.service.js';
import type { RunAcquisitionRepository } from '../acquisition/run-acquisition.repository.js';
import { createHarnessParentInputHash } from '../helpers/create-harness-parent-input-hash.helper.js';

import { HarnessRunLifecycleService } from './harness-run-lifecycle.service.js';
import type { RunLifecycleRepository } from './run-lifecycle.repository.js';

function createJob(data?: unknown): Job<unknown> {
  return {
    id: 'root-1',
    attemptsMade: 3,
    failedReason: 'provider unavailable',
    data: data ?? {
      kind: 'parent-request',
      requestId: 'request-1',
      meta: [],
      filters: {},
    },
  } as Job<unknown>;
}

function createServices() {
  const runAcquisition = {
    start: vi.fn(),
  } as unknown as RunAcquisitionRepository;
  const runRepository = {
    finish: vi.fn().mockResolvedValue('finished'),
    fail: vi.fn(async (_params, onFailure) => ({
      result: 'finished',
      outcome: await onFailure(
        {} as never,
        {
          parentPayload: {
            kind: 'parent-request',
            requestId: 'request-1',
            meta: [],
            filters: {},
          },
        } as never,
      ),
    })),
    correctStreamingFailure: vi.fn().mockResolvedValue('finished'),
  } as unknown as RunLifecycleRepository;
  const dlqLifecycle = {
    onJobCancelled: vi.fn(),
    handleFailed: vi.fn(async (_job, _reason, onFinalFailure) => {
      await onFinalFailure?.();
      return true;
    }),
  } as unknown as LifecycleService;
  const applicationFailures = {
    mark: vi.fn(),
  } as unknown as ApplicationFailureRegistryService;
  const finalFailures = {
    recordInTransaction: vi.fn().mockResolvedValue({ id: 'dlq-1' }),
    recordApplicationInTransaction: vi.fn().mockResolvedValue({ id: 'dlq-1' }),
  } as unknown as FinalFailureService;
  const dlqEvents = {
    broadcastEntryUpserted: vi.fn(),
  } as unknown as DlqEventsService;
  const chatStreaming = {
    streamResult: vi.fn(),
  } as unknown as HarnessChatStreamingService;
  const logger = { error: vi.fn() } as unknown as CoreLoggerService;
  return {
    service: new HarnessRunLifecycleService(
      runAcquisition,
      runRepository,
      dlqLifecycle,
      applicationFailures,
      finalFailures,
      dlqEvents,
      chatStreaming,
      logger,
    ),
    runAcquisition,
    runRepository,
    dlqLifecycle,
    applicationFailures,
    finalFailures,
    dlqEvents,
    chatStreaming,
    logger,
  };
}

describe('HarnessRunLifecycleService', () => {
  it('starts and returns the validated parent root attempt', async () => {
    const { service, runAcquisition } = createServices();
    const parentPayload = {
      kind: 'parent-request' as const,
      requestId: 'request-1',
      meta: [],
      filters: {},
    };
    const job = createJob(parentPayload);
    const expected = {
      requestId: 'request-1',
      rootJobId: 'root-1',
      attempt: 4,
      inputHash: createHarnessParentInputHash(job.data),
      parentPayload,
    };

    const stored: HarnessDomainRun = {
      ...expected,
      status: 'running',
      planVersion: null,
      planHash: null,
      interpretation: null,
      cancelRequestedAt: null,
      cancelReason: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      startedAt: new Date(),
      finishedAt: null,
    };
    vi.mocked(runAcquisition.start).mockResolvedValue(stored);

    await expect(service.start(job)).resolves.toBe(stored);
    expect(runAcquisition.start).toHaveBeenCalledWith(expected);
  });

  it.each(['unfinalized', 'not-found', 'unowned'] as const)(
    'rejects normal completion with an unsafe %s outcome',
    async (outcome) => {
      const { service, runRepository } = createServices();
      vi.mocked(runRepository.finish).mockResolvedValue(outcome);

      await expect(
        service.finish({
          requestId: 'request-1',
          rootJobId: 'root-1',
          attempt: 4,
          status: 'completed',
        }),
      ).rejects.toThrow(`was not finalized (${outcome})`);
    },
  );

  it.each([
    { outcome: 'finished', shouldStream: true },
    { outcome: 'already-terminal', shouldStream: false },
    { outcome: 'superseded', shouldStream: false },
  ] as const)(
    'returns streaming permission for $outcome',
    async ({ outcome, shouldStream }) => {
      const { service, runRepository } = createServices();
      vi.mocked(runRepository.finish).mockResolvedValue(outcome);

      await expect(
        service.finish({
          requestId: 'request-1',
          rootJobId: 'root-1',
          attempt: 4,
          status: 'completed',
        }),
      ).resolves.toBe(shouldStream);
    },
  );
  it('finalizes a winning attempt before streaming its response', async () => {
    const { service, runRepository, chatStreaming, applicationFailures } =
      createServices();
    const ctx = {
      requestId: 'request-1',
      outputs: { finalContent: 'response' },
    } as HarnessContext;
    const params = {
      requestId: 'request-1',
      rootJobId: 'root-1',
      attempt: 4,
      status: 'completed',
    } as const;

    await service.finishAndStream(ctx, params);

    expect(chatStreaming.streamResult).toHaveBeenCalledWith(ctx, 'completed');
    expect(
      vi.mocked(runRepository.finish).mock.invocationCallOrder[0],
    ).toBeLessThan(
      vi.mocked(chatStreaming.streamResult).mock.invocationCallOrder[0],
    );
    expect(applicationFailures.mark).not.toHaveBeenCalled();
  });

  it('does not stream an already-terminal duplicate', async () => {
    const { service, runRepository, chatStreaming } = createServices();
    vi.mocked(runRepository.finish).mockResolvedValue('already-terminal');

    await service.finishAndStream({ outputs: {} } as HarnessContext, {
      requestId: 'request-1',
      rootJobId: 'root-1',
      attempt: 4,
      status: 'completed',
    });

    expect(chatStreaming.streamResult).not.toHaveBeenCalled();
  });

  it('marks missing terminal content for application-failure DLQ handling', async () => {
    const { service, applicationFailures, runRepository } = createServices();

    await service.finishAndStream({ outputs: {} } as HarnessContext, {
      requestId: 'request-1',
      rootJobId: 'root-1',
      attempt: 4,
      status: 'failed',
    });

    expect(applicationFailures.mark).toHaveBeenCalledWith(
      'harness',
      'root-1',
      'No response content produced',
      true,
    );
    expect(runRepository.fail).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'failed' }),
      expect.any(Function),
      false,
    );
  });

  it('does not mark an application failure when cancellation wins', async () => {
    const { service, runRepository, applicationFailures, chatStreaming } =
      createServices();
    vi.mocked(runRepository.fail).mockResolvedValue({
      result: 'already-terminal',
      outcome: null,
    });

    await service.finishAndStream({ outputs: {} } as HarnessContext, {
      requestId: 'request-1',
      rootJobId: 'root-1',
      attempt: 4,
      status: 'failed',
    });

    expect(applicationFailures.mark).not.toHaveBeenCalled();
    expect(chatStreaming.streamResult).not.toHaveBeenCalled();
  });

  it('corrects completed to failed immediately when streaming throws', async () => {
    const { service, runRepository, chatStreaming } = createServices();
    const error = new Error('stream failed');
    vi.mocked(chatStreaming.streamResult).mockRejectedValueOnce(error);
    const params = {
      requestId: 'request-1',
      rootJobId: 'root-1',
      attempt: 4,
      status: 'completed',
    } as const;

    await expect(
      service.finishAndStream(
        { outputs: { finalContent: 'response' } } as HarnessContext,
        params,
      ),
    ).rejects.toBe(error);
    expect(runRepository.correctStreamingFailure).toHaveBeenCalledWith(params);
  });

  it('preserves the streaming error when its correction also fails', async () => {
    const { service, runRepository, chatStreaming, logger } = createServices();
    const error = new Error('stream failed');
    vi.mocked(chatStreaming.streamResult).mockRejectedValueOnce(error);
    vi.mocked(runRepository.correctStreamingFailure).mockRejectedValueOnce(
      new Error('database unavailable'),
    );

    await expect(
      service.finishAndStream({ outputs: {} } as HarnessContext, {
        requestId: 'request-1',
        rootJobId: 'root-1',
        attempt: 4,
        status: 'completed',
      }),
    ).rejects.toBe(error);
    expect(logger.error).toHaveBeenCalledOnce();
  });

  it('finalizes the exhausted parent before delegating DLQ completion', async () => {
    const { service, runRepository, dlqLifecycle } = createServices();
    const job = createJob();

    await service.onFailed(job);

    expect(runRepository.fail).toHaveBeenCalledWith(
      {
        requestId: 'request-1',
        rootJobId: 'root-1',
        attempt: 3,
        status: 'failed',
      },
      expect.any(Function),
    );
    expect(dlqLifecycle.handleFailed).toHaveBeenCalledWith(
      job,
      'provider unavailable',
      expect.any(Function),
      { recordFailure: false, permanent: false },
    );
  });

  it('keeps user cancellation out of the DLQ and finalizes both owners', async () => {
    const { service, runRepository, dlqLifecycle } = createServices();
    const job = createJob();
    job.failedReason = 'user-cancelled';
    const onChildFailed = vi.fn().mockResolvedValue(undefined);

    await service.onFailed(job, onChildFailed);

    expect(runRepository.finish).toHaveBeenCalledWith({
      requestId: 'request-1',
      rootJobId: 'root-1',
      attempt: 3,
      status: 'cancelled',
    });
    expect(onChildFailed).toHaveBeenCalledOnce();
    expect(dlqLifecycle.handleFailed).not.toHaveBeenCalled();
    expect(dlqLifecycle.onJobCancelled).toHaveBeenCalledWith(job);
  });

  it('suppresses a duplicate DLQ row for an attached required child', async () => {
    const { service, runRepository, dlqLifecycle } = createServices();
    const job = createJob({
      kind: 'domain-unit',
      requestId: 'request-1',
      rootJobId: 'root-1',
      unitId: 'research-1',
      attempt: 1,
    });
    job.parent = { id: 'root-1', queueKey: 'bull:harness' };

    await service.onFailed(job);

    expect(runRepository.finish).not.toHaveBeenCalled();
    expect(dlqLifecycle.handleFailed).toHaveBeenCalledWith(
      job,
      'provider unavailable',
      expect.any(Function),
      { recordFailure: false, permanent: false },
    );
  });

  it('isolates owner failures so parent and child durable handling both run', async () => {
    const { service, runRepository, logger } = createServices();
    const parentError = new Error('parent persistence unavailable');
    const childError = new Error('child persistence unavailable');
    vi.mocked(runRepository.fail).mockRejectedValueOnce(parentError);
    const onChildFailed = vi.fn().mockRejectedValueOnce(childError);

    await expect(service.onFailed(createJob(), onChildFailed)).rejects.toBe(
      parentError,
    );
    expect(onChildFailed).toHaveBeenCalledOnce();
    expect(logger.error).toHaveBeenCalledWith(
      'HarnessRunLifecycleService',
      expect.objectContaining({ msg: 'Child failure persistence also failed' }),
    );
  });

  it('finishes the parent before rethrowing an isolated child persistence failure', async () => {
    const { service, runRepository } = createServices();
    const childError = new Error('child persistence unavailable');

    await expect(
      service.onFailed(createJob(), async () => {
        throw childError;
      }),
    ).rejects.toBe(childError);
    expect(runRepository.fail).toHaveBeenCalledWith(
      expect.objectContaining({ requestId: 'request-1', status: 'failed' }),
      expect.any(Function),
    );
  });

  it.each([
    'finished',
    'already-terminal',
    'superseded',
    'not-found',
    'unowned',
  ] as const)('accepts a safe %s outcome', async (outcome) => {
    const { service, runRepository } = createServices();
    vi.mocked(runRepository.fail).mockResolvedValue({
      result: outcome,
      outcome: null,
    });

    await expect(service.onFailed(createJob())).resolves.toBeUndefined();
  });

  it('rejects an active run that was not finalized', async () => {
    const { service, runRepository } = createServices();
    vi.mocked(runRepository.fail).mockResolvedValue({
      result: 'unfinalized',
      outcome: null,
    });

    await expect(service.onFailed(createJob())).rejects.toThrow(
      'was not finalized (unfinalized)',
    );
  });

  it('retains generic DLQ behavior for malformed jobs', async () => {
    const { service, runRepository } = createServices();

    await service.onFailed(createJob({ kind: 'parent-request' }));

    expect(runRepository.finish).not.toHaveBeenCalled();
  });

  it('does not finalize while retry attempts remain', async () => {
    const { service, runRepository, dlqLifecycle } = createServices();
    vi.mocked(dlqLifecycle.handleFailed).mockResolvedValue(false);

    await service.onFailed(createJob());

    expect(runRepository.finish).not.toHaveBeenCalled();
  });
});
