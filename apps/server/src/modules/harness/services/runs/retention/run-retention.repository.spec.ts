import { describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../../../generated/prisma/client.js';
import type { RunPrismaService } from '../persistence/run-prisma.service.js';

import { RunRetentionRepository } from './run-retention.repository.js';

function createRepository() {
  const harnessDomainRun = {
    deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
  };
  const transaction = {
    $queryRaw: vi.fn().mockResolvedValue([]),
    deadLetterJob: {
      deleteMany: vi.fn((args: { where: { id: { in: string[] } } }) =>
        Promise.resolve({ count: args.where.id.in.length }),
      ),
      findMany: vi.fn().mockResolvedValue([]),
    },
    harnessDomainRun,
  };
  const persistence = {
    client: { harnessDomainRun },
    transaction: vi.fn(
      (operation: (client: Prisma.TransactionClient) => Promise<unknown>) =>
        operation(transaction as unknown as Prisma.TransactionClient),
    ),
  } as unknown as RunPrismaService;
  return {
    repository: new RunRetentionRepository(persistence),
    transaction,
    harnessDomainRun,
  };
}

function lockRetentionRows(
  transaction: ReturnType<typeof createRepository>['transaction'],
  runs: Array<Record<string, unknown>>,
): void {
  transaction.$queryRaw
    .mockResolvedValueOnce(runs)
    .mockResolvedValueOnce(
      runs.map((_, index) => ({ id: `dlq-${index + 1}` })),
    );
}

describe('RunRetentionRepository', () => {
  it('expires only completed/cancelled runs beyond the explicit 24-hour window', async () => {
    const { repository, transaction, harnessDomainRun } = createRepository();
    const now = new Date('2026-12-10T12:00:00.000Z');
    lockRetentionRows(transaction, [
      { requestId: 'request-1', status: 'completed' },
    ]);

    await expect(repository.deleteExpiredFinished(now)).resolves.toBe(1);
    expect(harnessDomainRun.deleteMany).toHaveBeenCalledWith({
      where: { requestId: { in: ['request-1'] } },
    });
  });

  it('does not expire a run with an unresolved Active reinstatement claim', async () => {
    const { repository, transaction, harnessDomainRun } = createRepository();
    lockRetentionRows(transaction, [
      { requestId: 'request-1', status: 'completed' },
    ]);
    transaction.deadLetterJob.findMany.mockResolvedValue([
      {
        requestId: 'request-1',
        jobName: 'request-1',
        jobId: 'job-1',
        payload: {},
      },
    ]);

    await expect(repository.deleteExpiredFinished()).resolves.toBe(0);
    expect(harnessDomainRun.deleteMany).not.toHaveBeenCalled();
  });

  it('atomically erases DLQ rows before deleting an unprotected failed run', async () => {
    const { repository, transaction, harnessDomainRun } = createRepository();
    lockRetentionRows(transaction, [
      { requestId: 'request-1', status: 'failed' },
    ]);

    await expect(
      repository.deleteRemoved([{ id: 'dlq-1', requestId: 'request-1' }]),
    ).resolves.toEqual({
      deleted: 1,
      deletedIds: ['dlq-1'],
      releasedRequestIds: ['request-1'],
    });
    expect(transaction.deadLetterJob.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ['dlq-1'] }, status: 'Removed' },
    });
    expect(harnessDomainRun.deleteMany).toHaveBeenCalledWith({
      where: { requestId: { in: ['request-1'] }, status: 'failed' },
    });
  });

  it('retains attachments for a pending/running durable root', async () => {
    const { repository, transaction, harnessDomainRun } = createRepository();
    lockRetentionRows(transaction, [
      { requestId: 'request-1', status: 'running' },
    ]);

    await expect(
      repository.deleteRemoved([{ id: 'dlq-1', requestId: 'request-1' }]),
    ).resolves.toEqual({
      deleted: 1,
      deletedIds: ['dlq-1'],
      releasedRequestIds: [],
    });
    expect(harnessDomainRun.deleteMany).not.toHaveBeenCalled();
  });

  it('retains completed/cancelled scopes instead of releasing live outputs', async () => {
    const { repository, transaction, harnessDomainRun } = createRepository();
    lockRetentionRows(transaction, [
      { requestId: 'request-1', status: 'completed' },
      { requestId: 'request-2', status: 'cancelled' },
    ]);

    await expect(
      repository.deleteRemoved([
        { id: 'dlq-1', requestId: 'request-1' },
        { id: 'dlq-2', requestId: 'request-2' },
      ]),
    ).resolves.toEqual({
      deleted: 2,
      deletedIds: ['dlq-1', 'dlq-2'],
      releasedRequestIds: [],
    });
    expect(harnessDomainRun.deleteMany).not.toHaveBeenCalled();
  });

  it('protects legacy internal rows through their normalized payload identity', async () => {
    const { repository, transaction, harnessDomainRun } = createRepository();
    lockRetentionRows(transaction, [
      { requestId: 'request-1', status: 'failed' },
    ]);
    transaction.deadLetterJob.findMany.mockResolvedValue([
      {
        requestId: null,
        jobName: 'domain-unit',
        jobId: 'child-1',
        payload: {
          kind: 'domain-unit',
          requestId: 'request-1',
          rootJobId: 'root-1',
          unitId: 'research-1',
          attempt: 1,
        },
      },
    ]);

    await expect(
      repository.deleteRemoved([{ id: 'dlq-1', requestId: 'request-1' }]),
    ).resolves.toEqual({
      deleted: 1,
      deletedIds: ['dlq-1'],
      releasedRequestIds: [],
    });
    expect(harnessDomainRun.deleteMany).not.toHaveBeenCalled();
  });

  it('retains the failed run while another correlated DLQ record remains', async () => {
    const { repository, transaction, harnessDomainRun } = createRepository();
    lockRetentionRows(transaction, [
      { requestId: 'request-1', status: 'failed' },
    ]);
    transaction.deadLetterJob.findMany.mockResolvedValue([
      { requestId: 'request-1', jobName: 'domain-unit' },
    ]);

    await repository.deleteRemoved([{ id: 'dlq-1', requestId: 'request-1' }]);

    expect(harnessDomainRun.deleteMany).not.toHaveBeenCalled();
  });
});
