import { describe, expect, it, vi } from 'vitest';

import { DeadLetterFailureRepository } from './dead-letter-failure.repository.js';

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
    updateManyAndReturn: vi.fn().mockResolvedValue([]),
  };
  const repository = new DeadLetterFailureRepository({
    client: { deadLetterJob },
  } as never);
  return { repository, deadLetterJob };
}

describe('DeadLetterFailureRepository', () => {
  it('clears only failures older than the completing job', async () => {
    const { repository, deadLetterJob } = createRepository();
    const completedAt = new Date('2026-01-02T00:00:00.000Z');
    deadLetterJob.updateManyAndReturn.mockResolvedValue([
      { ...claimRecord, status: 'Cleared' },
    ]);

    await expect(
      repository.clearCompletedFailure(claimRecord, completedAt),
    ).resolves.toMatchObject({ status: 'Cleared' });
    expect(deadLetterJob.updateManyAndReturn).toHaveBeenCalledWith({
      where: {
        id: 'dlq-1',
        queueName: 'harness',
        jobId: 'old-job-1',
        status: 'Failed',
        reinstateClaimedAt: null,
        reinstateClaimToken: null,
        OR: [
          { status: { not: 'Failed' } },
          { failedAt: null },
          { failedAt: { lt: completedAt } },
        ],
      },
      data: expect.objectContaining({
        status: 'Cleared',
        failedReason: null,
        reinstateClaimToken: null,
      }),
    });
  });
});
