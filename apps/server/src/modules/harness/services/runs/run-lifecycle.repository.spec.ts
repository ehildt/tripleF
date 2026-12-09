import { describe, expect, it, vi } from 'vitest';

import { Prisma } from '../../../../generated/prisma/client.js';
import type { HarnessJobPayload } from '../../dtos/harness-job.dto.js';

import { DomainPlanRepository } from './domain-plan.repository.js';
import { HarnessInterpretationCheckpointSchema } from './harness-run-checkpoint.schema.js';
import { RunLifecycleRepository } from './run-lifecycle.repository.js';
import type { RunPrismaService } from './run-prisma.service.js';

const PARENT_PAYLOAD: HarnessJobPayload = {
  kind: 'parent-request',
  requestId: 'request-1',
  meta: [],
  filters: {},
};

function createInterpretation() {
  return HarnessInterpretationCheckpointSchema.parse({
    inputHash: 'a'.repeat(64),
    intent: { template: 'text', tools: [], reasoning: '' },
    inputTokens: 10,
    outputTokens: 5,
  });
}

function createRepository() {
  const harnessDomainRun = {
    createMany: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    findUnique: vi.fn(),
  };
  const harnessDomainUnit = {
    deleteMany: vi.fn(),
    findMany: vi.fn().mockResolvedValue([]),
    updateMany: vi.fn().mockResolvedValue({ count: 0 }),
  };
  const harnessDomainDependency = {
    deleteMany: vi.fn(),
    updateMany: vi.fn().mockResolvedValue({ count: 0 }),
  };
  const harnessDomainSubscription = { deleteMany: vi.fn() };
  const harnessDomainOutbox = {
    updateMany: vi.fn().mockResolvedValue({ count: 0 }),
  };
  const transaction = {
    $queryRaw: vi.fn(),
    harnessDomainRun,
    harnessDomainUnit,
    harnessDomainDependency,
    harnessDomainSubscription,
    harnessDomainOutbox,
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
    new DomainPlanRepository(persistence),
  );
  return {
    repository,
    transaction,
    harnessDomainRun,
    harnessDomainUnit,
    harnessDomainDependency,
    harnessDomainSubscription,
    harnessDomainOutbox,
  };
}

describe('RunLifecycleRepository', () => {
  it('starts and finishes one guarded root attempt', async () => {
    const { repository, transaction, harnessDomainRun } = createRepository();
    transaction.$queryRaw.mockResolvedValue([
      {
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        status: 'pending',
      },
    ]);
    harnessDomainRun.update.mockResolvedValue({ requestId: 'request-1' });
    harnessDomainRun.updateMany.mockResolvedValue({ count: 1 });

    await repository.start({
      requestId: 'request-1',
      rootJobId: 'job-1',
      attempt: 1,
      inputHash: 'a'.repeat(64),
      parentPayload: PARENT_PAYLOAD,
    });
    await expect(
      repository.finish({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        status: 'completed',
      }),
    ).resolves.toBe('finished');

    expect(harnessDomainRun.createMany).toHaveBeenCalledWith({
      data: expect.objectContaining({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        status: 'running',
        startedAt: expect.any(Date),
      }),
      skipDuplicates: true,
    });
    expect(harnessDomainRun.update).toHaveBeenCalledWith({
      where: { requestId: 'request-1' },
      data: {
        attempt: 1,
        status: 'running',
        startedAt: expect.any(Date),
        finishedAt: null,
        parentPayload: PARENT_PAYLOAD,
      },
    });
    expect(harnessDomainRun.updateMany).toHaveBeenCalledWith({
      where: {
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        status: 'running',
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
      },
      data: { status: 'failed', finishedAt: expect.any(Date) },
    });
  });

  it('rejects root takeover, stale attempts, and terminal resurrection', async () => {
    const { repository, transaction, harnessDomainRun } = createRepository();
    const running = {
      requestId: 'request-1',
      rootJobId: 'job-1',
      attempt: 2,
      status: 'running',
    };
    transaction.$queryRaw
      .mockResolvedValueOnce([{ ...running, rootJobId: 'job-2' }])
      .mockResolvedValueOnce([running])
      .mockResolvedValueOnce([{ ...running, status: 'completed' }]);

    await expect(
      repository.start({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 3,
        inputHash: 'a'.repeat(64),
        parentPayload: PARENT_PAYLOAD,
      }),
    ).rejects.toThrow('root job mismatch');
    await expect(
      repository.start({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        inputHash: 'a'.repeat(64),
        parentPayload: PARENT_PAYLOAD,
      }),
    ).rejects.toThrow('attempt is stale');
    await expect(
      repository.start({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 3,
        inputHash: 'a'.repeat(64),
        parentPayload: PARENT_PAYLOAD,
      }),
    ).rejects.toThrow('already terminal');
    expect(harnessDomainRun.update).not.toHaveBeenCalled();
  });

  it('reactivates a failed run through a fresh attempt-one DLQ root', async () => {
    const { repository, transaction, harnessDomainRun } = createRepository();
    transaction.$queryRaw.mockResolvedValue([
      {
        requestId: 'request-1',
        rootJobId: 'old-root',
        attempt: 3,
        status: 'failed',
        planVersion: null,
        planHash: null,
        interpretation: null,
      },
    ]);
    harnessDomainRun.update.mockResolvedValue({ requestId: 'request-1' });

    await repository.start({
      requestId: 'request-1',
      rootJobId: 'new-root',
      attempt: 1,
      inputHash: 'a'.repeat(64),
      parentPayload: PARENT_PAYLOAD,
    });

    expect(harnessDomainRun.update).toHaveBeenCalledWith({
      where: { requestId: 'request-1' },
      data: expect.objectContaining({
        rootJobId: 'new-root',
        attempt: 1,
        status: 'running',
        finishedAt: null,
      }),
    });
  });

  it('preserves checkpoint topology for unchanged fresh-root reinstatement', async () => {
    const {
      repository,
      transaction,
      harnessDomainRun,
      harnessDomainUnit,
      harnessDomainDependency,
      harnessDomainSubscription,
      harnessDomainOutbox,
    } = createRepository();
    transaction.$queryRaw.mockResolvedValue([
      {
        requestId: 'request-1',
        rootJobId: 'old-root',
        attempt: 3,
        status: 'failed',
        planVersion: 1,
        planHash: 'stored-hash',
        interpretation: createInterpretation(),
      },
    ]);
    harnessDomainRun.update.mockResolvedValue({ requestId: 'request-1' });

    await repository.start({
      requestId: 'request-1',
      rootJobId: 'new-root',
      attempt: 1,
      inputHash: 'a'.repeat(64),
      parentPayload: PARENT_PAYLOAD,
    });

    const data = vi.mocked(harnessDomainRun.update).mock.calls[0][0].data;
    expect(data).not.toHaveProperty('planVersion');
    expect(data).not.toHaveProperty('interpretation');
    expect(harnessDomainUnit.deleteMany).not.toHaveBeenCalled();
    expect(harnessDomainDependency.deleteMany).not.toHaveBeenCalled();
    expect(harnessDomainSubscription.deleteMany).not.toHaveBeenCalled();
    expect(harnessDomainOutbox.updateMany).toHaveBeenCalledWith({
      where: { requestId: 'request-1' },
      data: {
        rootJobId: 'new-root',
        dispatchJobId: null,
        publishedAt: null,
        failedAt: null,
        lastError: null,
      },
    });
  });

  it('resets unfinished worker state under unchanged fresh-root recovery', async () => {
    const {
      repository,
      transaction,
      harnessDomainUnit,
      harnessDomainDependency,
      harnessDomainOutbox,
    } = createRepository();
    transaction.$queryRaw.mockResolvedValue([
      {
        requestId: 'request-1',
        rootJobId: 'old-root',
        attempt: 3,
        status: 'failed',
        planVersion: 1,
        planHash: 'stored-hash',
        interpretation: createInterpretation(),
      },
    ]);
    harnessDomainUnit.findMany.mockResolvedValue([{ unitId: 'research-1' }]);

    await repository.start({
      requestId: 'request-1',
      rootJobId: 'new-root',
      attempt: 1,
      inputHash: 'a'.repeat(64),
      parentPayload: PARENT_PAYLOAD,
    });

    expect(harnessDomainUnit.updateMany).toHaveBeenCalledWith({
      where: {
        requestId: 'request-1',
        unitId: { in: ['research-1'] },
      },
      data: {
        state: 'pending',
        childJobId: null,
        outputRef: null,
        executionResult: Prisma.DbNull,
        error: null,
        queuedAt: null,
        dispatchedAt: null,
        executionAttempt: null,
      },
    });
    expect(harnessDomainDependency.updateMany).toHaveBeenCalledWith({
      where: {
        requestId: 'request-1',
        producerUnitId: { in: ['research-1'] },
      },
      data: { outputRef: null },
    });
    expect(harnessDomainOutbox.updateMany).toHaveBeenCalledWith({
      where: { requestId: 'request-1' },
      data: expect.objectContaining({ rootJobId: 'new-root' }),
    });
    expect(harnessDomainUnit.deleteMany).not.toHaveBeenCalled();
  });

  it('clears checkpoint topology before reinterpreting an edited DLQ payload', async () => {
    const {
      repository,
      transaction,
      harnessDomainRun,
      harnessDomainUnit,
      harnessDomainDependency,
      harnessDomainSubscription,
    } = createRepository();
    transaction.$queryRaw.mockResolvedValue([
      {
        requestId: 'request-1',
        rootJobId: 'old-root',
        attempt: 3,
        status: 'failed',
        planVersion: 1,
        planHash: 'stored-hash',
        interpretation: createInterpretation(),
      },
    ]);
    harnessDomainRun.update.mockResolvedValue({ requestId: 'request-1' });

    await repository.start({
      requestId: 'request-1',
      rootJobId: 'new-root',
      attempt: 1,
      inputHash: 'b'.repeat(64),
      parentPayload: PARENT_PAYLOAD,
    });

    expect(harnessDomainDependency.deleteMany).toHaveBeenCalledWith({
      where: { requestId: 'request-1' },
    });
    expect(harnessDomainSubscription.deleteMany).toHaveBeenCalledWith({
      where: { requestId: 'request-1' },
    });
    expect(harnessDomainUnit.deleteMany).toHaveBeenCalledWith({
      where: { requestId: 'request-1' },
    });
    expect(harnessDomainRun.update).toHaveBeenCalledWith({
      where: { requestId: 'request-1' },
      data: expect.objectContaining({
        rootJobId: 'new-root',
        planVersion: null,
        planHash: null,
        interpretation: Prisma.DbNull,
      }),
    });
  });

  it('advances a failed run for the next automatic same-root attempt', async () => {
    const { repository, transaction, harnessDomainRun } = createRepository();
    transaction.$queryRaw.mockResolvedValue([
      {
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        status: 'failed',
      },
    ]);
    harnessDomainRun.update.mockResolvedValue({ requestId: 'request-1' });

    await repository.start({
      requestId: 'request-1',
      rootJobId: 'job-1',
      attempt: 2,
      inputHash: 'a'.repeat(64),
      parentPayload: PARENT_PAYLOAD,
    });

    expect(harnessDomainRun.update).toHaveBeenCalledWith({
      where: { requestId: 'request-1' },
      data: expect.objectContaining({ attempt: 2, status: 'running' }),
    });
  });

  it('allows forward attempts after an earlier start failed to commit', async () => {
    const { repository, transaction, harnessDomainRun } = createRepository();
    transaction.$queryRaw.mockResolvedValue([
      {
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        status: 'running',
      },
    ]);
    harnessDomainRun.update.mockResolvedValue({ requestId: 'request-1' });

    await repository.start({
      requestId: 'request-1',
      rootJobId: 'job-1',
      attempt: 3,
      inputHash: 'a'.repeat(64),
      parentPayload: PARENT_PAYLOAD,
    });

    expect(harnessDomainRun.update).toHaveBeenCalledWith({
      where: { requestId: 'request-1' },
      data: expect.objectContaining({ attempt: 3, status: 'running' }),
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
});
