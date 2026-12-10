import { describe, expect, it, vi } from 'vitest';

import { Prisma } from '../../../../../generated/prisma/client.js';
import type { HarnessJobPayload } from '../../../dtos/harness-job.dto.js';
import { DomainUnitCancellationRepository } from '../cancellation/domain-unit-cancellation.repository.js';
import { HARNESS_DOMAIN_PLAN_VERSION } from '../harness-run.constant.js';
import { createHarnessParentInputHash } from '../helpers/create-harness-parent-input-hash.helper.js';
import type { RunPrismaService } from '../persistence/run-prisma.service.js';
import { DomainPlanRepository } from '../plan/domain-plan.repository.js';
import { HarnessInterpretationCheckpointSchema } from '../plan/harness-run-checkpoint.schema.js';

import { RunAcquisitionRepository } from './run-acquisition.repository.js';

const PARENT_PAYLOAD: HarnessJobPayload = {
  kind: 'parent-request',
  requestId: 'request-1',
  meta: [],
  filters: {},
};

function createInterpretation() {
  return HarnessInterpretationCheckpointSchema.parse({
    inputHash: 'a'.repeat(64),
    intent: { template: 'text', reasoning: '' },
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
  const repository = new RunAcquisitionRepository(
    persistence,
    new DomainPlanRepository(persistence),
    new DomainUnitCancellationRepository(),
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

describe('RunAcquisitionRepository', () => {
  it('starts one guarded root attempt', async () => {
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

    await repository.start({
      requestId: 'request-1',
      rootJobId: 'job-1',
      attempt: 1,
      inputHash: 'a'.repeat(64),
      parentPayload: PARENT_PAYLOAD,
    });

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

  it('adopts a cancelled fresh root without resetting or executing its plan', async () => {
    const {
      repository,
      transaction,
      harnessDomainRun,
      harnessDomainUnit,
      harnessDomainDependency,
    } = createRepository();
    transaction.$queryRaw.mockResolvedValue([
      {
        requestId: 'request-1',
        rootJobId: 'old-root',
        attempt: 3,
        status: 'failed',
        parentPayload: PARENT_PAYLOAD,
        interpretation: null,
        planVersion: null,
        planHash: null,
        cancelRequestedAt: new Date(),
        cancelReason: 'user-cancelled',
      },
    ]);
    harnessDomainRun.update.mockResolvedValue({
      requestId: 'request-1',
      rootJobId: 'new-root',
      status: 'cancelled',
    });

    const result = await repository.start({
      requestId: 'request-1',
      rootJobId: 'new-root',
      attempt: 1,
      inputHash: createHarnessParentInputHash(PARENT_PAYLOAD),
      parentPayload: PARENT_PAYLOAD,
    });

    expect(result.status).toBe('cancelled');
    expect(harnessDomainRun.update).toHaveBeenCalledWith({
      where: { requestId: 'request-1' },
      data: expect.objectContaining({
        rootJobId: 'new-root',
        attempt: 1,
        status: 'cancelled',
        finishedAt: expect.any(Date),
      }),
    });
    expect(harnessDomainUnit.updateMany).toHaveBeenCalledWith({
      where: {
        requestId: 'request-1',
        state: { in: ['pending', 'queued', 'running'] },
      },
      data: { state: 'cancelled', error: null },
    });
    expect(harnessDomainDependency.updateMany).not.toHaveBeenCalled();
  });

  it('uses the durable attempt for a cancellation-only requeue', async () => {
    const { repository, transaction, harnessDomainRun } = createRepository();
    const cancelled = {
      requestId: 'request-1',
      rootJobId: 'job-1',
      attempt: 4,
      status: 'running',
      parentPayload: null,
      cancelRequestedAt: new Date(),
      cancelReason: 'user-cancelled',
    };
    transaction.$queryRaw.mockResolvedValue([cancelled]);

    await expect(
      repository.start({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        inputHash: 'a'.repeat(64),
        parentPayload: PARENT_PAYLOAD,
      }),
    ).resolves.toBe(cancelled);
    expect(harnessDomainRun.update).not.toHaveBeenCalled();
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
        planVersion: HARNESS_DOMAIN_PLAN_VERSION,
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
        planVersion: HARNESS_DOMAIN_PLAN_VERSION,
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
        planVersion: HARNESS_DOMAIN_PLAN_VERSION,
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

  it.each([
    {
      label: 'an outdated plan version',
      planVersion: HARNESS_DOMAIN_PLAN_VERSION + 1,
      planHash: 'stored-hash',
    },
    {
      label: 'a missing plan hash',
      planVersion: HARNESS_DOMAIN_PLAN_VERSION,
      planHash: null,
    },
  ])('resets unchanged-input topology with $label', async (metadata) => {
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
        ...metadata,
        interpretation: createInterpretation(),
      },
    ]);

    await repository.start({
      requestId: 'request-1',
      rootJobId: 'new-root',
      attempt: 1,
      inputHash: 'a'.repeat(64),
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
    expect(harnessDomainOutbox.updateMany).not.toHaveBeenCalled();
    expect(harnessDomainRun.update).toHaveBeenCalledWith({
      where: { requestId: 'request-1' },
      data: expect.objectContaining({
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
});
