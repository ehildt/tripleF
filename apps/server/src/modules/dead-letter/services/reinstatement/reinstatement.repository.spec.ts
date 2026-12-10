import { describe, expect, it, vi } from 'vitest';

import { ReinstatementRepository } from './reinstatement.repository.js';

const claimRecord = {
  id: 'dlq-1',
  jobId: 'old-job-1',
  status: 'Failed',
  requestId: 'req-1',
  rootJobId: 'root-1',
  queueName: 'harness',
  reinstateClaimedAt: null,
  reinstateClaimToken: null,
} as const;

function createRepository() {
  const deadLetterJob = {
    updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    updateManyAndReturn: vi.fn().mockResolvedValue([]),
    findMany: vi.fn().mockResolvedValue([]),
  };
  const $queryRaw = vi.fn().mockResolvedValue([]);
  const $transaction = vi.fn(
    (operation: (client: unknown) => Promise<unknown>) =>
      operation({ deadLetterJob, $queryRaw }),
  );
  const repository = new ReinstatementRepository({
    client: { deadLetterJob },
    transaction: $transaction,
  } as never);
  return { repository, deadLetterJob, $queryRaw };
}

describe('ReinstatementRepository', () => {
  it('persists deterministic replacement identity and rollback state before insertion', async () => {
    const { repository, deadLetterJob } = createRepository();

    await expect(
      repository.claimForReinstatement(claimRecord, 'new-job-1', {
        requestId: 'req-1',
        rootJobId: 'new-job-1',
      }),
    ).resolves.toBe(true);
    expect(deadLetterJob.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'dlq-1',
        status: 'Failed',
        reinstateClaimedAt: null,
      },
      data: {
        status: 'Active',
        jobId: 'new-job-1',
        requestId: 'req-1',
        rootJobId: 'new-job-1',
        reinstateClaimedAt: expect.any(Date),
        reinstateClaimToken: 'new-job-1',
        reinstateQueuedAt: null,
        reinstatePreviousStatus: 'Failed',
        reinstatePreviousJobId: 'old-job-1',
        reinstatePreviousRootJobId: 'root-1',
        updatedAt: expect.any(Date),
      },
    });
  });

  it('rolls back an uninserted replacement to the complete prior identity', async () => {
    const { repository, deadLetterJob } = createRepository();

    await repository.releaseReinstatementClaim(claimRecord, 'new-job-1');

    expect(deadLetterJob.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'dlq-1',
        jobId: 'new-job-1',
        status: 'Active',
        reinstateClaimedAt: { not: null },
        reinstateClaimToken: 'new-job-1',
      },
      data: {
        status: 'Failed',
        jobId: 'old-job-1',
        requestId: 'req-1',
        rootJobId: 'root-1',
        reinstateClaimedAt: null,
        reinstateClaimToken: null,
        reinstateQueuedAt: null,
        reinstatePreviousStatus: null,
        reinstatePreviousJobId: null,
        reinstatePreviousRootJobId: null,
        updatedAt: expect.any(Date),
      },
    });
  });

  it('marks queue acceptance without ending the terminal lease', async () => {
    const { repository, deadLetterJob } = createRepository();

    await expect(
      repository.markReinstatementQueued('dlq-1', 'new-job-1', 'claim-token'),
    ).resolves.toBe(true);

    expect(deadLetterJob.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'dlq-1',
        jobId: 'new-job-1',
        status: { in: ['Active', 'Failed'] },
        reinstateClaimedAt: { not: null },
        reinstateClaimToken: 'claim-token',
      },
      data: {
        reinstateQueuedAt: expect.any(Date),
        updatedAt: expect.any(Date),
      },
    });
  });

  it('fences expired recovery with a new claim generation', async () => {
    const { repository, deadLetterJob } = createRepository();
    const cutoff = new Date();

    await expect(
      repository.renewExpiredClaim(
        { ...claimRecord, reinstateClaimToken: 'old-token' },
        'recovery-token',
        cutoff,
      ),
    ).resolves.toBe(true);
    expect(deadLetterJob.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'dlq-1',
        jobId: 'old-job-1',
        status: 'Failed',
        reinstateClaimToken: 'old-token',
        reinstateClaimedAt: { not: null, lt: cutoff },
      },
      data: {
        reinstateClaimToken: 'recovery-token',
        reinstateClaimedAt: expect.any(Date),
        updatedAt: expect.any(Date),
      },
    });
  });

  it('selects only expired Active or leased Failed claims', async () => {
    const { repository, deadLetterJob } = createRepository();
    const cutoff = new Date();

    await repository.findExpiredClaims(cutoff);

    expect(deadLetterJob.findMany).toHaveBeenCalledWith({
      where: {
        status: { in: ['Active', 'Failed'] },
        reinstateClaimedAt: { not: null, lt: cutoff },
      },
      orderBy: { reinstateClaimedAt: 'asc' },
    });
  });

  it('settles only the current expired recovery token', async () => {
    const { repository, deadLetterJob } = createRepository();
    const claimed = { ...claimRecord, reinstateClaimToken: 'old-token' };
    deadLetterJob.updateManyAndReturn.mockResolvedValue([
      { ...claimed, status: 'Cleared', reinstateClaimToken: null },
    ]);

    await repository.completeClaimRecovery(claimed, 'recovery-token', {
      status: 'Cleared',
      failedReason: null,
    });

    expect(deadLetterJob.updateManyAndReturn).toHaveBeenCalledWith({
      where: {
        id: 'dlq-1',
        jobId: 'old-job-1',
        status: 'Failed',
        reinstateClaimToken: 'recovery-token',
      },
      data: expect.objectContaining({
        status: 'Cleared',
        failedReason: null,
        reinstateClaimToken: null,
      }),
    });
  });
});
