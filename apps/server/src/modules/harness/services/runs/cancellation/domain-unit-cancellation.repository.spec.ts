import { describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../../../generated/prisma/client.js';

import { DomainUnitCancellationRepository } from './domain-unit-cancellation.repository.js';

describe('DomainUnitCancellationRepository', () => {
  it('cancels every unfinished unit through the supplied transaction', async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 2 });
    const transaction = {
      harnessDomainUnit: { updateMany },
    } as unknown as Prisma.TransactionClient;
    const repository = new DomainUnitCancellationRepository();

    await repository.cancelUnfinished(transaction, 'request-1');

    expect(updateMany).toHaveBeenCalledWith({
      where: {
        requestId: 'request-1',
        state: { in: ['pending', 'queued', 'running'] },
      },
      data: { state: 'cancelled', error: null },
    });
  });
});
