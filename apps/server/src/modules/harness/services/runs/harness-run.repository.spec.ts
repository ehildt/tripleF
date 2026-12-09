import { describe, expect, it, vi } from 'vitest';

import type { DatabaseConfig } from '../../../database/configs/database-config.adapter.js';
import type { CompiledDomainPlan } from '../../helpers/planning/compile-domain-plan.helper.types.js';

import { createDomainPlanHash } from './create-domain-plan-hash.helper.js';
import { createDomainUnitChildJobId } from './create-domain-unit-child-job-id.helper.js';
import { HarnessRunRepository } from './harness-run.repository.js';

function createPlan(): CompiledDomainPlan {
  return {
    units: [
      {
        id: 'research-1',
        domain: 'research',
        task: 'Research the topic',
        dependsOn: [],
        required: true,
        activation: 'classifier',
      },
      {
        id: 'obsidian-1',
        domain: 'obsidian',
        task: 'Curate the research',
        dependsOn: ['research-1'],
        input: {
          dataType: 'obsidian.task',
          schemaVersion: 1,
          data: {
            operation: 'create',
            grants: [],
          },
        },
        required: false,
        activation: 'subscription',
      },
    ],
    dependencies: [
      {
        producerUnitId: 'research-1',
        consumerUnitId: 'obsidian-1',
        required: false,
      },
    ],
    subscriptions: [
      {
        id: 'subscription-1',
        producerUnitId: 'research-1',
        consumerUnitId: 'obsidian-1',
        outputType: 'research.result',
        schemaVersion: 1,
        activation: 'subscription',
        active: true,
      },
    ],
  };
}

function createRepository() {
  const harnessDomainRun = {
    createMany: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    findUnique: vi.fn(),
  };
  const harnessDomainUnit = {
    createMany: vi.fn(),
    updateMany: vi.fn(),
    findMany: vi.fn(),
  };
  const harnessDomainDependency = {
    createMany: vi.fn(),
    findMany: vi.fn(),
  };
  const harnessDomainSubscription = {
    createMany: vi.fn(),
    findMany: vi.fn(),
  };
  const transaction = {
    $queryRaw: vi.fn(),
    harnessDomainRun,
    harnessDomainUnit,
    harnessDomainDependency,
    harnessDomainSubscription,
  };
  const prisma = {
    $transaction: vi.fn(
      async (operation: (tx: typeof transaction) => Promise<unknown>) =>
        operation(transaction),
    ),
    harnessDomainRun,
    harnessDomainUnit,
    harnessDomainDependency,
    harnessDomainSubscription,
  };
  const repository = new HarnessRunRepository({
    url: 'postgresql://unused',
  } as DatabaseConfig);
  Object.assign(repository, { _prisma: prisma });

  return {
    repository,
    prisma,
    transaction,
    harnessDomainRun,
    harnessDomainUnit,
    harnessDomainDependency,
    harnessDomainSubscription,
  };
}

describe('HarnessRunRepository', () => {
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
      }),
    ).rejects.toThrow('root job mismatch');
    await expect(
      repository.start({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
      }),
    ).rejects.toThrow('attempt is stale');
    await expect(
      repository.start({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 3,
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
      },
    ]);
    harnessDomainRun.update.mockResolvedValue({ requestId: 'request-1' });

    await repository.start({
      requestId: 'request-1',
      rootJobId: 'new-root',
      attempt: 1,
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

  it('persists units, dependencies, subscriptions, and plan identity in one transaction', async () => {
    const {
      repository,
      prisma,
      transaction,
      harnessDomainUnit,
      harnessDomainDependency,
      harnessDomainSubscription,
      harnessDomainRun,
    } = createRepository();
    transaction.$queryRaw.mockResolvedValue([
      {
        planVersion: null,
        planHash: null,
        rootJobId: 'job-1',
        attempt: 1,
        status: 'running',
      },
    ]);
    const plan = createPlan();

    await expect(
      repository.persistPlan({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        plan,
      }),
    ).resolves.toBe(true);

    expect(prisma.$transaction).toHaveBeenCalledOnce();
    expect(transaction.$queryRaw).toHaveBeenCalledOnce();
    expect(harnessDomainUnit.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          unitId: 'research-1',
          position: 0,
          required: true,
        }),
        expect.objectContaining({
          unitId: 'obsidian-1',
          position: 1,
          required: false,
          activation: 'subscription',
          input: plan.units[1].input,
        }),
      ],
    });
    expect(harnessDomainDependency.createMany).toHaveBeenCalledWith({
      data: [
        {
          requestId: 'request-1',
          producerUnitId: 'research-1',
          consumerUnitId: 'obsidian-1',
          required: false,
        },
      ],
    });
    expect(harnessDomainSubscription.createMany).toHaveBeenCalledWith({
      data: [
        {
          requestId: 'request-1',
          subscriptionId: 'subscription-1',
          producerUnitId: 'research-1',
          consumerUnitId: 'obsidian-1',
          outputType: 'research.result',
          schemaVersion: 1,
          activation: 'subscription',
          active: true,
        },
      ],
    });
    expect(harnessDomainRun.update).toHaveBeenCalledWith({
      where: { requestId: 'request-1' },
      data: {
        planVersion: 1,
        planHash: createDomainPlanHash(plan),
      },
    });
  });

  it('acknowledges an identical persisted plan without rewriting claims', async () => {
    const { repository, transaction, harnessDomainUnit, harnessDomainRun } =
      createRepository();
    const plan = createPlan();
    transaction.$queryRaw.mockResolvedValue([
      {
        planVersion: 1,
        planHash: createDomainPlanHash(plan),
        rootJobId: 'job-1',
        attempt: 1,
        status: 'running',
      },
    ]);

    await expect(
      repository.persistPlan({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        plan,
      }),
    ).resolves.toBe(false);
    expect(harnessDomainUnit.createMany).not.toHaveBeenCalled();
    expect(harnessDomainRun.update).not.toHaveBeenCalled();
  });

  it('rejects a conflicting plan and a missing run', async () => {
    const { repository, transaction, harnessDomainUnit } = createRepository();
    transaction.$queryRaw.mockResolvedValueOnce([
      {
        planVersion: 1,
        planHash: 'different',
        rootJobId: 'job-1',
        attempt: 1,
        status: 'running',
      },
    ]);

    await expect(
      repository.persistPlan({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        plan: createPlan(),
      }),
    ).rejects.toThrow('Harness domain plan is already recorded');
    expect(harnessDomainUnit.createMany).not.toHaveBeenCalled();

    transaction.$queryRaw.mockResolvedValueOnce([]);
    await expect(
      repository.persistPlan({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        plan: createPlan(),
      }),
    ).rejects.toThrow('Harness domain run does not exist');
  });

  it('rejects plan writes from another root, stale attempt, or terminal run', async () => {
    const { repository, transaction, harnessDomainUnit } = createRepository();
    const params = {
      requestId: 'request-1',
      rootJobId: 'job-1',
      attempt: 1,
      plan: createPlan(),
    };
    transaction.$queryRaw
      .mockResolvedValueOnce([
        {
          planVersion: null,
          planHash: null,
          rootJobId: 'job-2',
          attempt: 1,
          status: 'running',
        },
      ])
      .mockResolvedValueOnce([
        {
          planVersion: null,
          planHash: null,
          rootJobId: 'job-1',
          attempt: 2,
          status: 'running',
        },
      ])
      .mockResolvedValueOnce([
        {
          planVersion: null,
          planHash: null,
          rootJobId: 'job-1',
          attempt: 1,
          status: 'completed',
        },
      ]);

    await expect(repository.persistPlan(params)).rejects.toThrow(
      'plan root job mismatch',
    );
    await expect(repository.persistPlan(params)).rejects.toThrow(
      'plan attempt is stale',
    );
    await expect(repository.persistPlan(params)).rejects.toThrow(
      'requires a running request',
    );
    expect(harnessDomainUnit.createMany).not.toHaveBeenCalled();
  });

  it('allows only one pending-to-queued claim and reserves its child ID', async () => {
    const { repository, harnessDomainUnit } = createRepository();
    harnessDomainUnit.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });
    const params = {
      requestId: 'request-1',
      rootJobId: 'job-1',
      attempt: 1,
      unitId: 'obsidian-1',
      activation: 'subscription',
    } as const;

    const first = await repository.claimPendingUnit(params);
    const second = await repository.claimPendingUnit(params);

    expect(first).toEqual({
      requestId: 'request-1',
      unitId: 'obsidian-1',
      childJobId: createDomainUnitChildJobId(params),
    });
    expect(second).toBeNull();
    expect(harnessDomainUnit.updateMany).toHaveBeenNthCalledWith(1, {
      where: {
        requestId: 'request-1',
        unitId: 'obsidian-1',
        activation: 'subscription',
        state: 'pending',
        childJobId: null,
        run: {
          is: { status: 'running', rootJobId: 'job-1', attempt: 1 },
        },
      },
      data: {
        state: 'queued',
        childJobId: createDomainUnitChildJobId(params),
        queuedAt: expect.any(Date),
      },
    });
  });

  it('queries dependencies by producer and subscriptions by exact version', async () => {
    const { repository, harnessDomainDependency, harnessDomainSubscription } =
      createRepository();

    await repository.listDependenciesByProducer('request-1', 'research-1');
    await repository.listActiveSubscriptions({
      requestId: 'request-1',
      producerUnitId: 'research-1',
      outputType: 'research.result',
      schemaVersion: 1,
    });

    expect(harnessDomainDependency.findMany).toHaveBeenCalledWith({
      where: { requestId: 'request-1', producerUnitId: 'research-1' },
      orderBy: { consumerUnitId: 'asc' },
    });
    expect(harnessDomainSubscription.findMany).toHaveBeenCalledWith({
      where: {
        requestId: 'request-1',
        producerUnitId: 'research-1',
        outputType: 'research.result',
        schemaVersion: 1,
        active: true,
      },
      orderBy: { subscriptionId: 'asc' },
    });
  });
});
