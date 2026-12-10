import type { Job } from 'bullmq';
import { describe, expect, it, vi } from 'vitest';

import type { QueueConfigService } from '../../../queue/configs/queue-config.service.js';
import type { DlqEventsService } from '../dlq-events.service.js';

import type { DeadLetterFailureRepository } from './dead-letter-failure.repository.js';
import { FinalFailureService } from './final-failure.service.js';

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
    upsertByQueueJob: vi.fn(),
    recordClaimedFailure: vi.fn(),
  } as unknown as DeadLetterFailureRepository;
  const broadcastEntryUpserted = vi.fn();
  const service = new FinalFailureService(
    repository,
    {
      config: { failedJobRetryDelayMs: 1000 },
    } as QueueConfigService,
    { broadcastEntryUpserted } as unknown as DlqEventsService,
  );
  return { service, repository, broadcastEntryUpserted };
}

describe('FinalFailureService', () => {
  it('persists and publishes a final failure with its retry deadline', async () => {
    const { service, repository, broadcastEntryUpserted } = buildService();
    const now = Date.now();
    vi.mocked(repository.upsertByQueueJob).mockResolvedValue({
      id: 'record-1',
    } as never);

    await expect(service.record(createJob(), 'boom')).resolves.toEqual({
      id: 'record-1',
    });

    expect(repository.upsertByQueueJob).toHaveBeenCalledWith(
      { queueName: 'harness', jobId: 'job-1', jobName: 'req-1' },
      expect.objectContaining({
        queueName: 'harness',
        jobId: 'job-1',
        jobName: 'req-1',
        status: 'Failed',
        failedReason: 'boom',
        attemptsMade: 3,
        nextRetryAt: expect.any(Date),
        payload: { meta: [], filters: {} },
      }),
    );
    const [, data] = vi.mocked(repository.upsertByQueueJob).mock.calls[0];
    const nextRetryAt = data.nextRetryAt as Date;
    expect(nextRetryAt.getTime()).toBeGreaterThanOrEqual(now + 1000);
    expect(nextRetryAt.getTime()).toBeLessThan(now + 2000);
    expect(broadcastEntryUpserted).toHaveBeenCalledWith({ id: 'record-1' });
  });

  it('persists a thrown failure transactionally without an early event', async () => {
    const { service, repository, broadcastEntryUpserted } = buildService();
    const transaction = {} as never;

    await service.recordInTransaction(
      createJob(),
      'transactional failure',
      transaction,
    );

    expect(repository.upsertByQueueJob).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({ failedReason: 'transactional failure' }),
      transaction,
    );
    expect(broadcastEntryUpserted).not.toHaveBeenCalled();
  });

  it('persists logical request and root correlation for a technical child', async () => {
    const { service, repository } = buildService();
    vi.mocked(repository.upsertByQueueJob).mockResolvedValue({
      id: 'record-1',
    } as never);

    await service.record(
      createJob({
        id: 'child-1',
        name: 'domain-unit',
        data: {
          kind: 'domain-unit',
          requestId: 'req-1',
          rootJobId: 'root-1',
          unitId: 'research-1',
          attempt: 1,
        },
      }),
      'boom',
    );

    expect(repository.upsertByQueueJob).toHaveBeenCalledWith(
      { queueName: 'harness', jobId: 'child-1', jobName: 'domain-unit' },
      expect.objectContaining({ requestId: 'req-1', rootJobId: 'root-1' }),
    );
  });

  it('works for any queue without Harness correlation', async () => {
    const { service, repository, broadcastEntryUpserted } = buildService();
    vi.mocked(repository.upsertByQueueJob).mockResolvedValue({
      id: 'record-1',
    } as never);

    await service.record(
      createJob({
        name: 'vectorize',
        queueName: 'vectorize',
        id: 'vjob-9',
        data: {
          userId: 'sess-1',
          sessionId: 'sess-1',
          requestId: 'req-42',
          tier: 'episodic',
          role: 'user',
          text: 'Hello',
        },
      }),
      'embed 404',
    );

    expect(repository.upsertByQueueJob).toHaveBeenCalledWith(
      { queueName: 'vectorize', jobId: 'vjob-9', jobName: 'vectorize' },
      expect.objectContaining({
        queueName: 'vectorize',
        jobId: 'vjob-9',
        jobName: 'vectorize',
        requestId: undefined,
        rootJobId: undefined,
        status: 'Failed',
        nextRetryAt: expect.any(Date),
        payload: expect.objectContaining({ requestId: 'req-42' }),
      }),
    );
    expect(broadcastEntryUpserted).toHaveBeenCalledWith({ id: 'record-1' });
  });

  it('persists an application failure in the run transaction while preserving its lease', async () => {
    const { service, repository, broadcastEntryUpserted } = buildService();
    const transaction = {} as never;

    await service.recordApplicationInTransaction(
      {
        requestId: 'req-1',
        rootJobId: 'root-1',
        attempt: 2,
        parentPayload: {
          kind: 'parent-request',
          requestId: 'req-1',
          meta: [],
          filters: {},
        },
        failedReason: 'application failure',
      },
      transaction,
    );

    expect(repository.upsertByQueueJob).toHaveBeenCalledWith(
      { queueName: 'harness', jobId: 'root-1', jobName: 'req-1' },
      expect.objectContaining({
        requestId: 'req-1',
        rootJobId: 'root-1',
        attemptsMade: 2,
        failedReason: 'application failure',
      }),
      transaction,
    );
    const [, data] = vi.mocked(repository.upsertByQueueJob).mock.calls[0];
    expect(data).not.toHaveProperty('reinstateClaimedAt');
    expect(data).not.toHaveProperty('reinstateClaimToken');
    expect(broadcastEntryUpserted).not.toHaveBeenCalled();
  });

  it('uses the caller-resolved reason without publishing a claimed failure early', async () => {
    const { service, repository, broadcastEntryUpserted } = buildService();
    const job = createJob({ failedReason: 'stale technical failure' });
    const record = { id: 'record-1' } as never;
    vi.mocked(repository.recordClaimedFailure).mockResolvedValue({
      id: 'record-1',
    } as never);

    await expect(
      service.recordClaimed(
        job,
        record,
        'recovery-token',
        'resolved application failure',
      ),
    ).resolves.toEqual({ id: 'record-1' });

    expect(repository.recordClaimedFailure).toHaveBeenCalledWith(
      record,
      'recovery-token',
      expect.objectContaining({ failedReason: 'resolved application failure' }),
    );
    expect(repository.upsertByQueueJob).not.toHaveBeenCalled();
    expect(broadcastEntryUpserted).not.toHaveBeenCalled();
  });
});
