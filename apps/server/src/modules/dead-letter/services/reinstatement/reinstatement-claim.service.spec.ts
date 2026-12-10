import type { Queue } from 'bullmq';
import { describe, expect, it, vi } from 'vitest';

import { VECTORIZE_QUEUE } from '../../../queue/constants/queue.constants.js';
import type { DeadLetterRepository } from '../dead-letter.repository.js';

import { createReinstatementRecord } from './test-fixtures/create-reinstatement-record.fixture.js';
import type { ReinstatementRepository } from './reinstatement.repository.js';
import { ReinstatementClaimService } from './reinstatement-claim.service.js';
import { ReinstatementQueueService } from './reinstatement-queue.service.js';

const buildService = () => {
  const harnessQueue = {
    add: vi.fn().mockResolvedValue({ id: 42 }),
    getJob: vi.fn().mockResolvedValue(undefined),
  } as unknown as Queue;
  const vectorizeQueue = {
    add: vi.fn().mockResolvedValue({ id: 42 }),
    getJob: vi.fn().mockResolvedValue(undefined),
  } as unknown as Queue;
  const repository = {
    findById: vi.fn(),
    claimForReinstatement: vi.fn().mockResolvedValue(true),
    releaseReinstatementClaim: vi.fn().mockResolvedValue(undefined),
    markReinstatementQueued: vi.fn().mockResolvedValue(true),
  };
  const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  const queues = new ReinstatementQueueService(
    logger as never,
    harnessQueue,
    vectorizeQueue,
    repository as unknown as DeadLetterRepository,
    repository as unknown as ReinstatementRepository,
  );
  const service = new ReinstatementClaimService(
    logger as never,
    repository as unknown as ReinstatementRepository,
    queues,
  );
  return { service, harnessQueue, vectorizeQueue, repository, logger };
};

describe('ReinstatementClaimService', () => {
  it('claims a failed parent and marks its replacement active', async () => {
    const { service, harnessQueue, repository } = buildService();

    await expect(service.reinstate(createReinstatementRecord())).resolves.toBe(
      true,
    );

    const [, replacementJobId, correlation] = vi.mocked(
      repository.claimForReinstatement,
    ).mock.calls[0];
    expect(correlation).toEqual({
      requestId: 'req-1',
      rootJobId: replacementJobId,
    });
    expect(harnessQueue.add).toHaveBeenCalledWith(
      'interpret',
      {
        kind: 'parent-request',
        requestId: 'req-1',
        meta: [],
        filters: {},
      },
      {
        jobId: replacementJobId,
        removeOnComplete: false,
        removeOnFail: false,
      },
    );
    expect(repository.markReinstatementQueued).toHaveBeenCalledWith(
      'dlq-1',
      replacementJobId,
      replacementJobId,
    );
  });

  it('routes a vectorize record to the vectorize queue', async () => {
    const { service, harnessQueue, vectorizeQueue } = buildService();

    await service.reinstate(
      createReinstatementRecord({ queueName: VECTORIZE_QUEUE }),
    );

    expect(vectorizeQueue.add).toHaveBeenCalledOnce();
    expect(harnessQueue.add).not.toHaveBeenCalled();
  });

  it.each([
    {
      kind: 'domain-unit',
      payload: {
        kind: 'domain-unit',
        requestId: 'req-1',
        rootJobId: 'root-1',
        unitId: 'unit-1',
        attempt: 1,
      },
    },
    {
      kind: 'output-dispatch',
      payload: {
        kind: 'output-dispatch',
        requestId: 'req-1',
        rootJobId: 'root-1',
        eventId: 'event-1',
        producerUnitId: 'unit-1',
        outputType: 'research.result',
        schemaVersion: 1,
        outputRef: 'req-1/unit-1/research.result',
      },
    },
    {
      kind: 'response-completion',
      payload: {
        kind: 'response-completion',
        requestId: 'req-1',
        rootJobId: 'root-1',
      },
    },
  ] as const)(
    'does not independently reinstate internal $kind commands',
    async ({ payload }) => {
      const { service, harnessQueue, repository } = buildService();

      await expect(
        service.reinstate(createReinstatementRecord({ payload })),
      ).resolves.toBe(false);

      expect(harnessQueue.add).not.toHaveBeenCalled();
      expect(repository.claimForReinstatement).not.toHaveBeenCalled();
    },
  );

  it('skips records whose queue is not registered', async () => {
    const { service, harnessQueue, repository } = buildService();

    await expect(
      service.reinstate(
        createReinstatementRecord({ queueName: 'unknown-queue' }),
      ),
    ).resolves.toBe(false);

    expect(harnessQueue.add).not.toHaveBeenCalled();
    expect(repository.claimForReinstatement).not.toHaveBeenCalled();
  });

  it('does not insert queue work when the durable claim is lost', async () => {
    const { service, harnessQueue, repository } = buildService();
    vi.mocked(repository.claimForReinstatement).mockResolvedValue(false);

    await expect(service.reinstate(createReinstatementRecord())).resolves.toBe(
      false,
    );

    expect(harnessQueue.add).not.toHaveBeenCalled();
    expect(repository.releaseReinstatementClaim).not.toHaveBeenCalled();
  });

  it('preserves and marks a deterministically confirmed ambiguous insertion', async () => {
    const { service, harnessQueue, repository } = buildService();
    vi.mocked(harnessQueue.add).mockRejectedValue(new Error('timeout'));
    vi.mocked(harnessQueue.getJob).mockResolvedValue({
      id: 'existing',
    } as never);

    await expect(service.reinstate(createReinstatementRecord())).resolves.toBe(
      true,
    );

    expect(repository.releaseReinstatementClaim).not.toHaveBeenCalled();
    expect(repository.markReinstatementQueued).toHaveBeenCalledOnce();
  });

  it('contains secondary settlement failures within the current record', async () => {
    const { service, harnessQueue, repository, logger } = buildService();
    vi.mocked(harnessQueue.add).mockRejectedValue(new Error('timeout'));
    vi.mocked(repository.markReinstatementQueued).mockResolvedValue(false);
    vi.mocked(repository.findById).mockResolvedValue(
      createReinstatementRecord({ status: 'Cleared' }),
    );
    vi.mocked(harnessQueue.getJob).mockResolvedValue({
      getState: vi.fn().mockResolvedValue('waiting'),
      remove: vi.fn().mockRejectedValue(new Error('remove unavailable')),
    } as never);

    await expect(service.reinstate(createReinstatementRecord())).resolves.toBe(
      true,
    );

    expect(logger.error).toHaveBeenCalledWith(
      'ReinstatementClaimService',
      expect.objectContaining({
        msg: 'Failed to settle an accepted reinstatement replacement',
      }),
    );
  });

  it('retains the lease when insertion and lookup are both uncertain', async () => {
    const { service, harnessQueue, repository } = buildService();
    vi.mocked(harnessQueue.add).mockRejectedValue(new Error('timeout'));
    vi.mocked(harnessQueue.getJob).mockRejectedValue(
      new Error('backend unavailable'),
    );

    await expect(service.reinstate(createReinstatementRecord())).resolves.toBe(
      false,
    );

    expect(repository.releaseReinstatementClaim).not.toHaveBeenCalled();
  });

  it('releases only a claimed replacement confirmed absent from the queue', async () => {
    const { service, harnessQueue, repository } = buildService();
    vi.mocked(harnessQueue.add).mockRejectedValue(new Error('redis down'));

    await expect(service.reinstate(createReinstatementRecord())).resolves.toBe(
      false,
    );

    expect(repository.releaseReinstatementClaim).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'dlq-1' }),
      expect.any(String),
    );
  });

  it('reports insertion success when queue-acceptance marking fails', async () => {
    const { service, repository } = buildService();
    vi.mocked(repository.markReinstatementQueued).mockRejectedValue(
      new Error('database unavailable'),
    );

    await expect(service.reinstate(createReinstatementRecord())).resolves.toBe(
      true,
    );
    expect(repository.releaseReinstatementClaim).not.toHaveBeenCalled();
  });
});
