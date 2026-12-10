import { describe, expect, it, vi } from 'vitest';

import { Prisma } from '../../../../../generated/prisma/client.js';
import { DomainUnitCancellationRepository } from '../cancellation/domain-unit-cancellation.repository.js';
import type { RunPrismaService } from '../persistence/run-prisma.service.js';

import { RunLifecycleRepository } from './run-lifecycle.repository.js';

function createRepository() {
  const harnessDomainRun = {
    update: vi.fn(),
    updateMany: vi.fn(),
    findUnique: vi.fn(),
  };
  const harnessDomainUnit = {
    updateMany: vi.fn().mockResolvedValue({ count: 0 }),
  };
  const transaction = {
    $queryRaw: vi.fn(),
    harnessDomainRun,
    harnessDomainUnit,
  };
  const prisma = {
    $transaction: vi.fn(
      (operation: (client: Prisma.TransactionClient) => Promise<unknown>) =>
        operation(transaction as unknown as Prisma.TransactionClient),
    ),
    harnessDomainRun,
  };
  const persistence = {
    client: prisma,
    transaction: prisma.$transaction,
  } as unknown as RunPrismaService;
  const repository = new RunLifecycleRepository(
    persistence,
    new DomainUnitCancellationRepository(),
  );
  return { repository, transaction, harnessDomainRun, harnessDomainUnit };
}

describe('RunLifecycleRepository', () => {
  it('finishes one guarded root attempt', async () => {
    const { repository, harnessDomainRun } = createRepository();
    harnessDomainRun.updateMany.mockResolvedValue({ count: 1 });

    await expect(
      repository.finish({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        status: 'completed',
      }),
    ).resolves.toBe('finished');

    expect(harnessDomainRun.updateMany).toHaveBeenCalledWith({
      where: {
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        status: 'running',
        cancelRequestedAt: null,
      },
      data: { status: 'completed', finishedAt: expect.any(Date) },
    });
  });

  it('corrects a current completed run through the dedicated streaming-failure method', async () => {
    const { repository, harnessDomainRun } = createRepository();
    harnessDomainRun.updateMany.mockResolvedValue({ count: 1 });

    await expect(
      repository.correctStreamingFailure({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
      }),
    ).resolves.toBe('finished');
    expect(harnessDomainRun.updateMany).toHaveBeenCalledWith({
      where: {
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        status: 'completed',
      },
      data: { status: 'failed', finishedAt: expect.any(Date) },
    });
  });

  it('lets cancellation win the normal terminal-write race', async () => {
    const { repository, harnessDomainRun, harnessDomainUnit } =
      createRepository();
    harnessDomainRun.updateMany
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 1 });
    harnessDomainRun.findUnique.mockResolvedValue({
      requestId: 'request-1',
      rootJobId: 'job-1',
      attempt: 1,
      status: 'running',
      cancelRequestedAt: new Date(),
    });

    await expect(
      repository.finish({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        status: 'completed',
      }),
    ).resolves.toBe('already-terminal');
    expect(harnessDomainRun.updateMany).toHaveBeenNthCalledWith(2, {
      where: {
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        status: 'running',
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
  });

  it('does not let normal failure finalization overwrite completed state', async () => {
    const { repository, harnessDomainRun } = createRepository();
    harnessDomainRun.updateMany.mockResolvedValue({ count: 0 });
    harnessDomainRun.findUnique.mockResolvedValue({
      requestId: 'request-1',
      rootJobId: 'job-1',
      attempt: 1,
      status: 'completed',
    });

    await expect(
      repository.finish({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        status: 'failed',
      }),
    ).resolves.toBe('unfinalized');
    expect(harnessDomainRun.updateMany).toHaveBeenCalledWith({
      where: {
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        status: 'running',
        cancelRequestedAt: null,
      },
      data: { status: 'failed', finishedAt: expect.any(Date) },
    });
  });

  it('cancels the root and every unfinished unit in one transaction', async () => {
    const { repository, harnessDomainRun, harnessDomainUnit } =
      createRepository();
    harnessDomainRun.updateMany.mockResolvedValue({ count: 1 });

    await expect(
      repository.finish({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        status: 'cancelled',
      }),
    ).resolves.toBe('finished');
    expect(harnessDomainUnit.updateMany).toHaveBeenCalledWith({
      where: {
        requestId: 'request-1',
        state: { in: ['pending', 'queued', 'running'] },
      },
      data: { state: 'cancelled', error: null },
    });
  });

  it('does not let an older attempt finish a newer run', async () => {
    const { repository, harnessDomainRun } = createRepository();
    harnessDomainRun.updateMany.mockResolvedValue({ count: 0 });
    harnessDomainRun.findUnique.mockResolvedValue({
      requestId: 'request-1',
      rootJobId: 'job-1',
      attempt: 2,
      status: 'running',
    });

    await expect(
      repository.finish({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        status: 'completed',
      }),
    ).resolves.toBe('superseded');
  });

  it('distinguishes terminal no-ops from active unfinalized attempts', async () => {
    const { repository, harnessDomainRun } = createRepository();
    harnessDomainRun.updateMany.mockResolvedValue({ count: 0 });
    harnessDomainRun.findUnique
      .mockResolvedValueOnce({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        status: 'completed',
      })
      .mockResolvedValueOnce({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        status: 'running',
      });
    const params = {
      requestId: 'request-1',
      rootJobId: 'job-1',
      attempt: 1,
      status: 'completed',
    } as const;

    await expect(repository.finish(params)).resolves.toBe('already-terminal');
    await expect(repository.finish(params)).resolves.toBe('unfinalized');
  });

  it('distinguishes missing and unowned runs from owned active runs', async () => {
    const { repository, harnessDomainRun } = createRepository();
    harnessDomainRun.updateMany.mockResolvedValue({ count: 0 });
    harnessDomainRun.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        requestId: 'request-1',
        rootJobId: 'other-root',
        attempt: 1,
        status: 'running',
      });
    const params = {
      requestId: 'request-1',
      rootJobId: 'job-1',
      attempt: 1,
      status: 'failed',
    } as const;

    await expect(repository.finish(params)).resolves.toBe('not-found');
    await expect(repository.finish(params)).resolves.toBe('unowned');
  });

  it('commits a failed run and its DLQ participant under the run lock', async () => {
    const { repository, transaction, harnessDomainRun } = createRepository();
    const current = {
      requestId: 'request-1',
      rootJobId: 'job-1',
      attempt: 3,
      status: 'running',
      cancelRequestedAt: null,
    };
    transaction.$queryRaw.mockResolvedValue([current]);
    harnessDomainRun.updateMany.mockResolvedValue({ count: 1 });
    const onFailure = vi.fn().mockResolvedValue('dlq-entry');
    const params = {
      requestId: 'request-1',
      rootJobId: 'job-1',
      attempt: 3,
      status: 'failed',
    } as const;

    await expect(repository.fail(params, onFailure)).resolves.toEqual({
      result: 'finished',
      outcome: 'dlq-entry',
    });
    expect(onFailure).toHaveBeenCalledWith(transaction, current);
    expect(harnessDomainRun.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 3,
        status: 'running',
        cancelRequestedAt: null,
      }),
      data: { status: 'failed', finishedAt: expect.any(Date) },
    });
  });

  it('lets durable cancellation win without recording a new failure', async () => {
    const { repository, transaction, harnessDomainRun, harnessDomainUnit } =
      createRepository();
    transaction.$queryRaw.mockResolvedValue([
      {
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 3,
        status: 'running',
        cancelRequestedAt: new Date(),
      },
    ]);
    const onFailure = vi.fn();

    await expect(
      repository.fail(
        {
          requestId: 'request-1',
          rootJobId: 'job-1',
          attempt: 3,
          status: 'failed',
        },
        onFailure,
      ),
    ).resolves.toEqual({ result: 'already-terminal', outcome: null });
    expect(onFailure).not.toHaveBeenCalled();
    expect(harnessDomainRun.update).toHaveBeenCalledWith({
      where: { requestId: 'request-1' },
      data: { status: 'cancelled', finishedAt: expect.any(Date) },
    });
    expect(harnessDomainUnit.updateMany).toHaveBeenCalledWith({
      where: {
        requestId: 'request-1',
        state: { in: ['pending', 'queued', 'running'] },
      },
      data: { state: 'cancelled', error: null },
    });
  });

  it('does not record a failure for an unfinalized active attempt', async () => {
    const { repository, transaction, harnessDomainRun } = createRepository();
    transaction.$queryRaw.mockResolvedValue([
      {
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        status: 'running',
        cancelRequestedAt: null,
      },
    ]);
    harnessDomainRun.updateMany.mockResolvedValue({ count: 0 });
    const onFailure = vi.fn();

    await expect(
      repository.fail(
        {
          requestId: 'request-1',
          rootJobId: 'job-1',
          attempt: 1,
          status: 'failed',
        },
        onFailure,
      ),
    ).resolves.toEqual({ result: 'unfinalized', outcome: null });
    expect(onFailure).not.toHaveBeenCalled();
  });

  it('omits application-failure outcomes for superseded attempts', async () => {
    const { repository, transaction, harnessDomainRun } = createRepository();
    transaction.$queryRaw.mockResolvedValue([
      {
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 2,
        status: 'running',
        cancelRequestedAt: null,
      },
    ]);
    harnessDomainRun.updateMany.mockResolvedValue({ count: 0 });
    const onFailure = vi.fn();

    await expect(
      repository.fail(
        {
          requestId: 'request-1',
          rootJobId: 'job-1',
          attempt: 1,
          status: 'failed',
        },
        onFailure,
        false,
      ),
    ).resolves.toEqual({ result: 'superseded', outcome: null });
    expect(onFailure).not.toHaveBeenCalled();
  });
});
