import type { Job } from 'bullmq';
import { describe, expect, it, vi } from 'vitest';

import type { QueueConfigService } from '../../../queue/configs/queue-config.service.js';
import type { DeadLetterRepository } from '../dead-letter.repository.js';
import type { DlqEventsService } from '../dlq-events.service.js';

import type { ApplicationFailureRegistryService } from './application-failure-registry.service.js';
import type { DeadLetterFailureRepository } from './dead-letter-failure.repository.js';
import type { FinalFailureService } from './final-failure.service.js';
import { LifecycleService } from './lifecycle.service.js';
import type { RetainedJobRemovalService } from './retained-job-removal.service.js';

function createJob(overrides: Partial<Job> = {}): Job {
  return {
    name: 'req-1',
    queueName: 'harness',
    id: 'job-1',
    attemptsMade: 3,
    data: { meta: [], filters: {} },
    ...overrides,
  } as Job;
}

function buildService() {
  const repository = {
    findByQueueJob: vi.fn(),
    clearCompletedFailure: vi.fn(),
    settleRecordedFailure: vi.fn(),
    update: vi.fn(),
  };
  const broadcastEntryUpserted = vi.fn();
  const applicationFailures = {
    take: vi.fn(),
    clear: vi.fn(),
  };
  const finalFailures = {
    record: vi.fn().mockResolvedValue({ id: 'record-1' }),
  };
  const retainedJobs = { remove: vi.fn().mockResolvedValue(undefined) };
  const service = new LifecycleService(
    repository as unknown as DeadLetterRepository,
    repository as unknown as DeadLetterFailureRepository,
    {
      config: { defaultJobOptions: { attempts: 3 } },
    } as QueueConfigService,
    { broadcastEntryUpserted } as unknown as DlqEventsService,
    applicationFailures as unknown as ApplicationFailureRegistryService,
    finalFailures as unknown as FinalFailureService,
    retainedJobs as unknown as RetainedJobRemovalService,
  );
  return {
    service,
    repository,
    broadcastEntryUpserted,
    applicationFailures,
    finalFailures,
    retainedJobs,
  };
}

describe('LifecycleService', () => {
  describe('onJobCompleted', () => {
    it('clears the DLQ entry when one exists', async () => {
      const {
        service,
        repository,
        applicationFailures,
        broadcastEntryUpserted,
      } = buildService();
      vi.mocked(repository.findByQueueJob).mockResolvedValue({
        id: 'record-1',
      } as never);
      vi.mocked(repository.clearCompletedFailure).mockResolvedValue({
        id: 'record-1',
        status: 'Cleared',
      } as never);
      const job = createJob();

      await service.onJobCompleted(job);

      expect(repository.findByQueueJob).toHaveBeenCalledWith(
        'harness',
        'job-1',
      );
      expect(applicationFailures.take).toHaveBeenCalledWith('harness', 'job-1');
      expect(repository.clearCompletedFailure).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'record-1' }),
        expect.any(Date),
      );
      expect(broadcastEntryUpserted).toHaveBeenCalledWith({
        id: 'record-1',
        status: 'Cleared',
      });
    });

    it('preserves an application failure recovered after terminal completion', async () => {
      const { service, repository, broadcastEntryUpserted, retainedJobs } =
        buildService();
      const finishedOn = Date.now();
      vi.mocked(repository.findByQueueJob).mockResolvedValue({
        id: 'record-1',
        status: 'Failed',
        failedAt: new Date(finishedOn),
        reinstateClaimedAt: null,
      } as never);
      vi.mocked(repository.clearCompletedFailure).mockResolvedValue(null);

      await service.onJobCompleted(createJob({ finishedOn }));

      expect(repository.clearCompletedFailure).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'record-1' }),
        new Date(finishedOn),
      );
      expect(broadcastEntryUpserted).not.toHaveBeenCalled();
      expect(retainedJobs.remove).not.toHaveBeenCalled();
    });

    it('clears historical failure state and its marker for a cancelled job', async () => {
      const {
        service,
        repository,
        applicationFailures,
        finalFailures,
        broadcastEntryUpserted,
      } = buildService();
      vi.mocked(repository.findByQueueJob).mockResolvedValue({
        id: 'record-1',
      } as never);
      vi.mocked(repository.update).mockResolvedValue({
        id: 'record-1',
        status: 'Cleared',
      } as never);
      const job = createJob();

      await service.onJobCancelled(job);

      expect(applicationFailures.clear).toHaveBeenCalledWith(
        'harness',
        'job-1',
      );
      expect(finalFailures.record).not.toHaveBeenCalled();
      expect(repository.update).toHaveBeenCalledWith('record-1', {
        status: 'Cleared',
        failedReason: null,
        reinstateClaimedAt: null,
        reinstateClaimToken: null,
        reinstateQueuedAt: null,
        reinstatePreviousStatus: null,
        reinstatePreviousJobId: null,
        reinstatePreviousRootJobId: null,
      });
      expect(broadcastEntryUpserted).toHaveBeenCalledOnce();
    });

    it('removes a leased successful replacement only after clearing its record', async () => {
      const { service, repository, retainedJobs } = buildService();
      const job = createJob();
      vi.mocked(repository.findByQueueJob).mockResolvedValue({
        id: 'record-1',
        reinstateClaimedAt: new Date(),
      } as never);
      vi.mocked(repository.clearCompletedFailure).mockResolvedValue({
        id: 'record-1',
        status: 'Cleared',
      } as never);

      await service.onJobCompleted(job);

      expect(
        vi.mocked(repository.clearCompletedFailure).mock.invocationCallOrder[0],
      ).toBeLessThan(retainedJobs.remove.mock.invocationCallOrder[0]);
      expect(retainedJobs.remove).toHaveBeenCalledWith(job);
    });

    it('records an application failure before removing its leased replacement', async () => {
      const {
        service,
        repository,
        applicationFailures,
        finalFailures,
        retainedJobs,
      } = buildService();
      const job = createJob();
      vi.mocked(repository.findByQueueJob).mockResolvedValue({
        id: 'record-1',
        reinstateClaimedAt: new Date(),
      } as never);
      applicationFailures.take.mockReturnValue({
        failedReason: 'application failure',
        recorded: false,
      });

      await service.onJobCompleted(job);

      expect(finalFailures.record).toHaveBeenCalledWith(
        job,
        'application failure',
      );
      expect(finalFailures.record.mock.invocationCallOrder[0]).toBeLessThan(
        retainedJobs.remove.mock.invocationCallOrder[0],
      );
      expect(retainedJobs.remove).toHaveBeenCalledWith(job);
    });

    it('does not rerecord an atomically persisted application failure', async () => {
      const {
        service,
        applicationFailures,
        finalFailures,
        retainedJobs,
        broadcastEntryUpserted,
      } = buildService();
      applicationFailures.take.mockReturnValue({
        failedReason: 'application failure',
        recorded: true,
      });

      await service.onJobCompleted(createJob());

      expect(finalFailures.record).not.toHaveBeenCalled();
      expect(broadcastEntryUpserted).not.toHaveBeenCalled();
      expect(retainedJobs.remove).not.toHaveBeenCalled();
    });

    it('settles, publishes, and removes a leased recorded application failure', async () => {
      const {
        service,
        repository,
        applicationFailures,
        retainedJobs,
        broadcastEntryUpserted,
      } = buildService();
      const job = createJob();
      const leased = {
        id: 'record-1',
        queueName: 'harness',
        jobId: 'job-1',
        status: 'Failed',
        reinstateClaimedAt: new Date(),
        reinstateClaimToken: 'claim-token',
      } as never;
      vi.mocked(repository.findByQueueJob).mockResolvedValue(leased);
      vi.mocked(repository.settleRecordedFailure).mockResolvedValue({
        id: 'record-1',
        status: 'Failed',
      } as never);
      applicationFailures.take.mockReturnValue({
        failedReason: 'application failure',
        recorded: true,
      });

      await service.onJobCompleted(job);

      expect(repository.settleRecordedFailure).toHaveBeenCalledWith(leased);
      expect(broadcastEntryUpserted).toHaveBeenCalledWith({
        id: 'record-1',
        status: 'Failed',
      });
      expect(retainedJobs.remove).toHaveBeenCalledWith(job);
    });

    it('keeps a leased recorded failure when settlement loses ownership', async () => {
      const {
        service,
        repository,
        applicationFailures,
        retainedJobs,
        broadcastEntryUpserted,
      } = buildService();
      vi.mocked(repository.findByQueueJob).mockResolvedValue({
        id: 'record-1',
        reinstateClaimedAt: new Date(),
      } as never);
      vi.mocked(repository.settleRecordedFailure).mockResolvedValue(null);
      applicationFailures.take.mockReturnValue({
        failedReason: 'application failure',
        recorded: true,
      });

      await service.onJobCompleted(createJob());

      expect(broadcastEntryUpserted).not.toHaveBeenCalled();
      expect(retainedJobs.remove).not.toHaveBeenCalled();
    });

    it('does nothing when no DLQ entry exists', async () => {
      const { service, repository, broadcastEntryUpserted } = buildService();
      vi.mocked(repository.findByQueueJob).mockResolvedValue(null);

      await service.onJobCompleted(createJob());

      expect(repository.update).not.toHaveBeenCalled();
      expect(broadcastEntryUpserted).not.toHaveBeenCalled();
    });
  });

  describe('handleFailed', () => {
    it('records the final failure and removes the exhausted job', async () => {
      const { service, finalFailures, retainedJobs } = buildService();
      const job = createJob();

      await expect(service.handleFailed(job, 'boom')).resolves.toBe(true);

      expect(finalFailures.record).toHaveBeenCalledWith(job, 'boom');
      expect(retainedJobs.remove).toHaveBeenCalledWith(job);
    });

    it('finalizes durable state before recording and removing an exhausted job', async () => {
      const { service, finalFailures, retainedJobs } = buildService();
      const job = createJob();
      const order: string[] = [];
      finalFailures.record.mockImplementation(async () => {
        order.push('dlq');
        return { id: 'record-1' };
      });
      retainedJobs.remove.mockImplementation(async () => {
        order.push('remove');
      });

      await service.handleFailed(job, 'boom', async () => {
        order.push('durable');
      });

      expect(order).toEqual(['durable', 'dlq', 'remove']);
    });

    it('keeps the job and skips DLQ writes when durable finalization fails', async () => {
      const { service, finalFailures, retainedJobs } = buildService();
      const job = createJob();
      const error = new Error('durable write failed');

      await expect(
        service.handleFailed(job, 'boom', async () => {
          throw error;
        }),
      ).rejects.toBe(error);
      expect(finalFailures.record).not.toHaveBeenCalled();
      expect(retainedJobs.remove).not.toHaveBeenCalled();
    });

    it('skips recording and durable finalization while retry attempts remain', async () => {
      const { service, finalFailures, retainedJobs, applicationFailures } =
        buildService();
      const job = createJob({ attemptsMade: 1 });
      const onFinalFailure = vi.fn();

      await expect(
        service.handleFailed(job, 'boom', onFinalFailure),
      ).resolves.toBe(false);

      expect(applicationFailures.clear).toHaveBeenCalledWith(
        'harness',
        'job-1',
      );
      expect(onFinalFailure).not.toHaveBeenCalled();
      expect(finalFailures.record).not.toHaveBeenCalled();
      expect(retainedJobs.remove).not.toHaveBeenCalled();
    });

    it('can remove a parent-owned child without a duplicate DLQ record', async () => {
      const { service, finalFailures, retainedJobs } = buildService();
      const job = createJob();
      const onFinalFailure = vi.fn().mockResolvedValue(undefined);

      await expect(
        service.handleFailed(job, 'boom', onFinalFailure, {
          recordFailure: false,
        }),
      ).resolves.toBe(true);

      expect(onFinalFailure).toHaveBeenCalledOnce();
      expect(finalFailures.record).not.toHaveBeenCalled();
      expect(retainedJobs.remove).toHaveBeenCalledWith(job);
    });

    it('finalizes and records permanent failures while ordinary attempts remain', async () => {
      const { service, finalFailures, retainedJobs } = buildService();
      const job = createJob({ attemptsMade: 1 });
      const onFinalFailure = vi.fn().mockResolvedValue(undefined);

      await expect(
        service.handleFailed(job, 'invalid provider response', onFinalFailure, {
          permanent: true,
        }),
      ).resolves.toBe(true);

      expect(onFinalFailure).toHaveBeenCalledOnce();
      expect(finalFailures.record).toHaveBeenCalledWith(
        job,
        'invalid provider response',
      );
      expect(retainedJobs.remove).toHaveBeenCalledWith(job);
    });
  });
});
