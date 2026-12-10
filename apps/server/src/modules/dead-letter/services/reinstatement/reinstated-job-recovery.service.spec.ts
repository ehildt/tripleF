import type { Job, Queue } from 'bullmq';
import { describe, expect, it, vi } from 'vitest';

import type { DeadLetterRepository } from '../dead-letter.repository.js';
import type { DlqEventsService } from '../dlq-events.service.js';
import type { FinalFailureService } from '../lifecycle/final-failure.service.js';
import type { LifecycleService } from '../lifecycle/lifecycle.service.js';
import type { RetainedJobRemovalService } from '../lifecycle/retained-job-removal.service.js';

import { createReinstatementRecord } from './test-fixtures/create-reinstatement-record.fixture.js';
import { ReinstatedJobRecoveryService } from './reinstated-job-recovery.service.js';
import type { ReinstatementRepository } from './reinstatement.repository.js';
import { ReinstatementQueueService } from './reinstatement-queue.service.js';

const buildService = () => {
  const harnessQueue = {
    add: vi.fn().mockResolvedValue({ id: 42 }),
    getJob: vi.fn().mockResolvedValue(undefined),
  } as unknown as Queue;
  const repository = {
    findById: vi.fn(),
    markReinstatementQueued: vi.fn().mockResolvedValue(true),
    isClaimOwned: vi.fn().mockResolvedValue(true),
    completeClaimRecovery: vi.fn().mockResolvedValue({}),
  };
  const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  const lifecycle = {
    onJobCompleted: vi.fn().mockResolvedValue(undefined),
    onJobCancelled: vi.fn().mockResolvedValue(undefined),
    handleFailed: vi.fn(
      async (
        _job: Job,
        _reason: string | undefined,
        onFinalFailure?: () => Promise<void>,
      ) => {
        await onFinalFailure?.();
        return true;
      },
    ),
  };
  const finalFailures = {
    recordClaimed: vi.fn().mockResolvedValue({ id: 'dlq-1' }),
  };
  const retainedJobs = { remove: vi.fn().mockResolvedValue(undefined) };
  const dlqEvents = { broadcastEntryUpserted: vi.fn() };
  const runs = {
    findRun: vi.fn().mockResolvedValue({
      status: 'completed',
      rootJobId: 'old-job-1',
    }),
    finish: vi.fn().mockResolvedValue('finished'),
  };
  const cancellationCleanup = {
    recoverRequestCancellation: vi.fn().mockResolvedValue(undefined),
  };
  const queues = new ReinstatementQueueService(
    logger as never,
    harnessQueue,
    {} as Queue,
    repository as unknown as DeadLetterRepository,
    repository as unknown as ReinstatementRepository,
  );
  const service = new ReinstatedJobRecoveryService(
    repository as unknown as ReinstatementRepository,
    lifecycle as unknown as LifecycleService,
    finalFailures as unknown as FinalFailureService,
    retainedJobs as unknown as RetainedJobRemovalService,
    dlqEvents as unknown as DlqEventsService,
    runs as never,
    cancellationCleanup as never,
    queues,
  );
  return {
    service,
    harnessQueue,
    repository,
    lifecycle,
    finalFailures,
    retainedJobs,
    dlqEvents,
    runs,
    cancellationCleanup,
  };
};

describe('ReinstatedJobRecoveryService', () => {
  it('requeues a never-inserted claim with its durable job ID', async () => {
    const { service, harnessQueue, repository, runs } = buildService();
    const record = createReinstatementRecord({
      status: 'Active',
      jobId: 'claimed-job',
    });
    vi.mocked(runs.findRun).mockResolvedValue({
      status: 'running',
      rootJobId: 'old-job-1',
    } as never);

    await service.recoverMissing(record, 'recovery-token');

    expect(repository.isClaimOwned).toHaveBeenCalledWith(
      record,
      'recovery-token',
    );
    expect(harnessQueue.add).toHaveBeenCalledWith(
      'interpret',
      expect.any(Object),
      {
        jobId: 'claimed-job',
        removeOnComplete: false,
        removeOnFail: false,
      },
    );
    expect(repository.markReinstatementQueued).toHaveBeenCalledWith(
      'dlq-1',
      'claimed-job',
      'recovery-token',
    );
  });

  it('settles a completed claimed root instead of reinserting it', async () => {
    const { service, harnessQueue, repository } = buildService();
    const record = createReinstatementRecord({
      status: 'Active',
      jobId: 'claimed-job',
      reinstateQueuedAt: null,
    });

    await service.recoverMissing(record, 'recovery-token');

    expect(harnessQueue.add).not.toHaveBeenCalled();
    expect(repository.completeClaimRecovery).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'dlq-1' }),
      'recovery-token',
      expect.objectContaining({ status: 'Cleared' }),
    );
  });

  it('does not requeue a stale claim over a newer failed generation', async () => {
    const { service, harnessQueue, repository, runs } = buildService();
    const record = createReinstatementRecord({
      status: 'Active',
      jobId: 'claimed-job',
      rootJobId: 'claimed-job',
      reinstatePreviousRootJobId: 'old-job-1',
      reinstateQueuedAt: null,
    });
    vi.mocked(runs.findRun).mockResolvedValue({
      status: 'failed',
      rootJobId: 'newer-root',
    } as never);

    await expect(
      service.recoverMissing(record, 'recovery-token'),
    ).rejects.toThrow('Reinstated harness root is unowned: req-1');

    expect(harnessQueue.add).not.toHaveBeenCalled();
    expect(repository.completeClaimRecovery).not.toHaveBeenCalled();
  });

  it('uses the previous technical job as a legacy parent-root fallback', async () => {
    const { service, harnessQueue, runs } = buildService();
    const record = createReinstatementRecord({
      status: 'Active',
      jobId: 'claimed-job',
      rootJobId: 'claimed-job',
      reinstatePreviousRootJobId: null,
      reinstatePreviousJobId: 'old-job-1',
      reinstateQueuedAt: null,
    });
    vi.mocked(runs.findRun).mockResolvedValue({
      status: 'failed',
      rootJobId: 'old-job-1',
    } as never);

    await service.recoverMissing(record, 'recovery-token');

    expect(harnessQueue.add).toHaveBeenCalledOnce();
  });

  it('does not reexecute a leased Failed job whose queue marker is absent', async () => {
    const { service, harnessQueue, repository, runs } = buildService();
    const record = createReinstatementRecord({
      status: 'Failed',
      jobId: 'claimed-job',
      failedReason: 'recorded application failure',
      reinstateQueuedAt: null,
    });
    vi.mocked(runs.findRun).mockResolvedValue({
      status: 'failed',
      rootJobId: 'old-job-1',
    } as never);

    await service.recoverMissing(record, 'recovery-token');

    expect(harnessQueue.add).not.toHaveBeenCalled();
    expect(repository.completeClaimRecovery).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'dlq-1', jobId: 'claimed-job' }),
      'recovery-token',
      expect.objectContaining({
        status: 'Failed',
        failedReason: 'recorded application failure',
      }),
    );
  });

  it('settles and removes a retained completed replacement', async () => {
    const { service, repository, dlqEvents, retainedJobs } = buildService();
    const completed = {} as Job;
    const record = createReinstatementRecord({
      status: 'Active',
      jobId: 'claimed-job',
    });

    await service.recoverCompleted(record, completed, 'recovery-token');

    expect(repository.completeClaimRecovery).toHaveBeenCalledOnce();
    expect(dlqEvents.broadcastEntryUpserted).toHaveBeenCalledOnce();
    expect(retainedJobs.remove).toHaveBeenCalledWith(completed);
  });

  it('records a recovered Harness application failure instead of clearing it', async () => {
    const {
      service,
      repository,
      finalFailures,
      dlqEvents,
      retainedJobs,
      runs,
    } = buildService();
    const completed = {} as Job;
    const record = createReinstatementRecord({
      status: 'Active',
      jobId: 'claimed-job',
    });
    vi.mocked(runs.findRun).mockResolvedValue({
      status: 'failed',
      rootJobId: 'old-job-1',
    } as never);

    await service.recoverCompleted(record, completed, 'recovery-token');

    expect(finalFailures.recordClaimed).toHaveBeenCalledWith(
      completed,
      expect.objectContaining({ id: 'dlq-1', jobId: 'claimed-job' }),
      'recovery-token',
      'Harness application failure recovered',
    );
    expect(repository.completeClaimRecovery).not.toHaveBeenCalled();
    expect(dlqEvents.broadcastEntryUpserted).toHaveBeenCalledOnce();
    expect(retainedJobs.remove).toHaveBeenCalledWith(completed);
  });

  it('recovers a leased Failed application record with a retained completed job', async () => {
    const { service, repository, finalFailures, retainedJobs, runs } =
      buildService();
    const completed = {} as Job;
    const record = createReinstatementRecord({
      status: 'Failed',
      jobId: 'claimed-job',
      failedReason: 'recorded application failure',
      reinstateQueuedAt: new Date(),
    });
    vi.mocked(runs.findRun).mockResolvedValue({
      status: 'failed',
      rootJobId: 'old-job-1',
    } as never);

    await service.recoverCompleted(record, completed, 'recovery-token');

    expect(finalFailures.recordClaimed).not.toHaveBeenCalled();
    expect(repository.completeClaimRecovery).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'dlq-1' }),
      'recovery-token',
      expect.objectContaining({ status: 'Failed' }),
    );
    expect(retainedJobs.remove).toHaveBeenCalledWith(completed);
  });

  it('persists and records a retained failed replacement', async () => {
    const { service, repository, lifecycle, finalFailures, runs } =
      buildService();
    const record = createReinstatementRecord({
      status: 'Active',
      jobId: 'claimed-job',
    });
    const failed = {
      id: 'claimed-job',
      attemptsMade: 3,
      failedReason: 'provider unavailable',
      data: record.payload,
    } as Job;

    await service.recoverFailed(record, failed, 'recovery-token');

    expect(runs.finish).toHaveBeenCalledWith({
      requestId: 'req-1',
      rootJobId: 'claimed-job',
      attempt: 3,
      status: 'failed',
    });
    expect(lifecycle.handleFailed).toHaveBeenCalledWith(
      failed,
      'provider unavailable',
      expect.any(Function),
      { recordFailure: false, permanent: true },
    );
    expect(repository.completeClaimRecovery).not.toHaveBeenCalled();
    expect(finalFailures.recordClaimed).toHaveBeenCalledWith(
      failed,
      record,
      'recovery-token',
      'provider unavailable',
    );
  });

  it('preserves a retained cancellation as cancelled, not retryable failure', async () => {
    const { service, repository, lifecycle, runs, cancellationCleanup } =
      buildService();
    const record = createReinstatementRecord({
      status: 'Active',
      jobId: 'claimed-job',
    });
    const cancelled = {
      id: 'claimed-job',
      attemptsMade: 1,
      failedReason: 'user-cancelled',
      data: record.payload,
    } as Job;

    await service.recoverFailed(record, cancelled, 'recovery-token');

    expect(runs.finish).toHaveBeenCalledWith({
      requestId: 'req-1',
      rootJobId: 'claimed-job',
      attempt: 1,
      status: 'cancelled',
    });
    expect(repository.completeClaimRecovery).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'dlq-1', jobId: 'claimed-job' }),
      'recovery-token',
      expect.objectContaining({ status: 'Cleared', failedReason: null }),
    );
    expect(lifecycle.onJobCancelled).not.toHaveBeenCalled();
    expect(lifecycle.handleFailed).toHaveBeenCalledWith(
      cancelled,
      'user-cancelled',
      expect.any(Function),
      { recordFailure: false, permanent: true },
    );
    expect(cancellationCleanup.recoverRequestCancellation).toHaveBeenCalledWith(
      'req-1',
    );
  });

  it('does not consume a newer root generation during completed recovery', async () => {
    const { service, repository, lifecycle, runs } = buildService();
    const record = createReinstatementRecord({
      status: 'Active',
      jobId: 'claimed-job',
    });
    vi.mocked(runs.findRun).mockResolvedValue({
      status: 'completed',
      rootJobId: 'newer-root',
    } as never);

    await expect(
      service.recoverCompleted(record, {} as Job, 'recovery-token'),
    ).rejects.toThrow('Reinstated harness root is unowned: req-1');

    expect(lifecycle.onJobCompleted).not.toHaveBeenCalled();
    expect(repository.completeClaimRecovery).not.toHaveBeenCalled();
  });

  it.each([
    { runStatus: 'completed', dlqStatus: 'Cleared' },
    { runStatus: 'failed', dlqStatus: 'Failed' },
  ] as const)(
    'reconciles an evicted terminal job from $runStatus durable state',
    async ({ runStatus, dlqStatus }) => {
      const { service, harnessQueue, repository, runs } = buildService();
      const record = createReinstatementRecord({
        status: 'Active',
        jobId: 'claimed-job',
        reinstateQueuedAt: new Date(),
      });
      vi.mocked(runs.findRun).mockResolvedValue({
        status: runStatus,
        rootJobId: 'old-job-1',
      } as never);

      await service.recoverMissing(record, 'recovery-token');

      expect(harnessQueue.add).not.toHaveBeenCalled();
      expect(repository.completeClaimRecovery).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'dlq-1', jobId: 'claimed-job' }),
        'recovery-token',
        expect.objectContaining({ status: dlqStatus }),
      );
    },
  );

  it('does not apply a newer root outcome to an evicted stale claim', async () => {
    const { service, harnessQueue, repository, runs } = buildService();
    const record = createReinstatementRecord({
      status: 'Active',
      jobId: 'claimed-job',
      reinstateQueuedAt: new Date(),
    });
    vi.mocked(runs.findRun).mockResolvedValue({
      status: 'completed',
      rootJobId: 'newer-root',
    } as never);

    await expect(
      service.recoverMissing(record, 'recovery-token'),
    ).rejects.toThrow('Reinstated harness root is unowned: req-1');

    expect(harnessQueue.add).not.toHaveBeenCalled();
    expect(repository.completeClaimRecovery).not.toHaveBeenCalled();
  });
});
