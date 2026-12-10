import { describe, expect, it, vi } from 'vitest';

import { DeadLetterRetentionRepository } from './dead-letter-retention.repository.js';

function createRepository() {
  const deadLetterJob = {
    updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
  };
  const $queryRaw = vi.fn().mockResolvedValue([]);
  const $transaction = vi.fn(
    (operation: (client: unknown) => Promise<unknown>) =>
      operation({ deadLetterJob, $queryRaw }),
  );
  const repository = new DeadLetterRetentionRepository({
    client: { deadLetterJob },
    transaction: $transaction,
  } as never);
  return { repository, deadLetterJob, $queryRaw };
}

describe('DeadLetterRetentionRepository', () => {
  it('deletes generic records only while they remain Removed', async () => {
    const { repository, deadLetterJob, $queryRaw } = createRepository();
    $queryRaw.mockResolvedValue([{ id: 'dlq-1' }]);

    await expect(repository.hardDeleteMany(['dlq-1'])).resolves.toEqual({
      count: 1,
      deletedIds: ['dlq-1'],
    });
    expect(deadLetterJob.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ['dlq-1'] }, status: 'Removed' },
    });
  });

  it('moves retention status only from the selected source stage', async () => {
    const { repository, deadLetterJob } = createRepository();

    await repository.moveStatus(['dlq-1'], 'Removed', 'Cleared');

    expect(deadLetterJob.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['dlq-1'] }, status: 'Cleared' },
      data: { status: 'Removed', updatedAt: expect.any(Date) },
    });
  });
});
