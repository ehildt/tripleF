import { describe, expect, it, vi } from 'vitest';

import type { RunPrismaService } from '../persistence/run-prisma.service.js';

import { DomainUnitCancellationRepository } from './domain-unit-cancellation.repository.js';
import { RunCancellationRepository } from './run-cancellation.repository.js';

function createRepository() {
  const harnessDomainRun = {
    updateMany: vi.fn(),
    findMany: vi.fn(),
  };
  const harnessDomainUnit = { updateMany: vi.fn() };
  const deadLetterJob = {
    findFirst: vi.fn().mockResolvedValue(null),
    updateMany: vi.fn().mockResolvedValue({ count: 1 }),
  };
  const $queryRaw = vi
    .fn()
    .mockResolvedValue([{ requestId: 'request-1', status: 'running' }]);
  const transaction = {
    $queryRaw,
    harnessDomainRun,
    harnessDomainUnit,
    deadLetterJob,
  };
  const persistence = {
    client: { harnessDomainRun },
    transaction: vi.fn((operation: (client: unknown) => Promise<unknown>) =>
      operation(transaction),
    ),
  } as unknown as RunPrismaService;
  return {
    repository: new RunCancellationRepository(
      persistence,
      new DomainUnitCancellationRepository(),
    ),
    harnessDomainRun,
    harnessDomainUnit,
    deadLetterJob,
    $queryRaw,
  };
}

describe('RunCancellationRepository', () => {
  it('marks a running request and bounds its diagnostic', async () => {
    const { repository, harnessDomainRun } = createRepository();
    harnessDomainRun.updateMany.mockResolvedValue({ count: 1 });

    await expect(
      repository.request('request-1', 'user-cancelled'),
    ).resolves.toBe(true);
    expect(harnessDomainRun.updateMany).toHaveBeenCalledWith({
      where: { requestId: 'request-1', status: 'running' },
      data: {
        cancelRequestedAt: expect.any(Date),
        cancelReason: 'user-cancelled',
      },
    });
  });

  it('allows a failed run only with a correlated Active replacement', async () => {
    const { repository, harnessDomainRun, deadLetterJob, $queryRaw } =
      createRepository();
    $queryRaw.mockResolvedValue([{ requestId: 'request-1', status: 'failed' }]);
    deadLetterJob.findFirst.mockResolvedValue({ id: 'dlq-1' });
    harnessDomainRun.updateMany.mockResolvedValue({ count: 1 });

    await expect(
      repository.request('request-1', 'user-cancelled'),
    ).resolves.toBe(true);
    expect(deadLetterJob.findFirst).toHaveBeenCalledWith({
      where: {
        queueName: 'harness',
        requestId: 'request-1',
        status: 'Active',
        reinstateClaimedAt: { not: null },
      },
      select: { id: true },
    });
    expect(harnessDomainRun.updateMany).toHaveBeenCalledWith({
      where: { requestId: 'request-1', status: 'failed' },
      data: expect.objectContaining({ cancelReason: 'user-cancelled' }),
    });
  });

  it('rejects a failed run without an Active replacement', async () => {
    const { repository, harnessDomainRun, $queryRaw } = createRepository();
    $queryRaw.mockResolvedValue([{ requestId: 'request-1', status: 'failed' }]);

    await expect(
      repository.request('request-1', 'user-cancelled'),
    ).resolves.toBe(false);
    expect(harnessDomainRun.updateMany).not.toHaveBeenCalled();
  });

  it('finalizes failed/completed cancellation and unfinished units atomically', async () => {
    const { repository, harnessDomainRun, harnessDomainUnit, deadLetterJob } =
      createRepository();
    harnessDomainRun.updateMany.mockResolvedValue({ count: 1 });

    await expect(repository.finalizeTerminal('request-1', true)).resolves.toBe(
      true,
    );
    expect(harnessDomainRun.updateMany).toHaveBeenCalledWith({
      where: {
        requestId: 'request-1',
        status: { in: ['failed', 'completed'] },
        cancelRequestedAt: { not: null },
      },
      data: { status: 'cancelled', finishedAt: expect.any(Date) },
    });
    expect(harnessDomainUnit.updateMany).toHaveBeenCalledWith({
      where: {
        requestId: 'request-1',
        state: { in: ['pending', 'queued', 'running'] },
      },
      data: { state: 'cancelled', error: null },
    });
    expect(deadLetterJob.updateMany).toHaveBeenCalledWith({
      where: {
        queueName: 'harness',
        requestId: 'request-1',
        status: 'Active',
        reinstateClaimedAt: { not: null },
      },
      data: expect.objectContaining({
        status: 'Cleared',
        reinstateClaimToken: null,
      }),
    });
  });

  it('selects a bounded set of cancellation-only recovery roots', async () => {
    const { repository, harnessDomainRun } = createRepository();
    harnessDomainRun.findMany.mockResolvedValue([{ requestId: 'request-1' }]);

    await expect(repository.findRequested()).resolves.toHaveLength(1);
    expect(harnessDomainRun.findMany).toHaveBeenCalledWith({
      where: {
        status: { in: ['running', 'completed', 'failed'] },
        cancelRequestedAt: { not: null },
      },
      orderBy: { requestId: 'asc' },
      take: 100,
    });

    await repository.findRequested('request-100');
    expect(harnessDomainRun.findMany).toHaveBeenLastCalledWith({
      where: {
        status: { in: ['running', 'completed', 'failed'] },
        cancelRequestedAt: { not: null },
        requestId: { gt: 'request-100' },
      },
      orderBy: { requestId: 'asc' },
      take: 100,
    });
  });
});
