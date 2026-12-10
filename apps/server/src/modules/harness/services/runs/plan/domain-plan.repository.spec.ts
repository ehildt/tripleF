import { describe, expect, it, vi } from 'vitest';

import { Prisma } from '../../../../../generated/prisma/client.js';
import type { CompiledDomainPlan } from '../../../helpers/planning/compile-domain-plan.helper.types.js';
import type { RunPrismaService } from '../persistence/run-prisma.service.js';

import { createDomainPlanHash } from './helpers/create-domain-plan-hash.helper.js';
import { DomainPlanRepository } from './domain-plan.repository.js';
import { HarnessInterpretationCheckpointSchema } from './harness-run-checkpoint.schema.js';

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
          data: { operation: 'create', grants: [] },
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

function createPlanParams() {
  return {
    requestId: 'request-1',
    rootJobId: 'job-1',
    attempt: 1,
    plan: createPlan(),
    interpretation: HarnessInterpretationCheckpointSchema.parse({
      inputHash: 'a'.repeat(64),
      intent: { template: 'text', reasoning: '' },
      inputTokens: 10,
      outputTokens: 5,
    }),
  };
}

function createRepository() {
  const harnessDomainRun = { update: vi.fn() };
  const harnessDomainUnit = {
    createMany: vi.fn(),
    findMany: vi.fn(),
    deleteMany: vi.fn(),
  };
  const harnessDomainDependency = {
    createMany: vi.fn(),
    findMany: vi.fn(),
    deleteMany: vi.fn(),
  };
  const harnessDomainSubscription = {
    createMany: vi.fn(),
    findMany: vi.fn(),
    deleteMany: vi.fn(),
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
      (operation: (client: Prisma.TransactionClient) => Promise<unknown>) =>
        operation(transaction as unknown as Prisma.TransactionClient),
    ),
    harnessDomainUnit,
    harnessDomainDependency,
    harnessDomainSubscription,
  };
  const persistence = {
    client: prisma,
    transaction: prisma.$transaction,
  } as unknown as RunPrismaService;
  return {
    repository: new DomainPlanRepository(persistence),
    prisma,
    transaction,
    harnessDomainRun,
    harnessDomainUnit,
    harnessDomainDependency,
    harnessDomainSubscription,
  };
}

describe('DomainPlanRepository', () => {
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
        interpretation: null,
      },
    ]);
    const plan = createPlan();

    await expect(
      repository.persistPlan({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        plan,
        interpretation: createPlanParams().interpretation,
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
        interpretation: createPlanParams().interpretation,
      },
    });
  });

  it('acknowledges an identical persisted plan without rewriting claims', async () => {
    const { repository, transaction, harnessDomainUnit, harnessDomainRun } =
      createRepository();
    const plan = createPlan();
    const params = createPlanParams();
    params.interpretation.intent.clarificationQuestion = undefined;
    transaction.$queryRaw.mockResolvedValue([
      {
        planVersion: 1,
        planHash: createDomainPlanHash(plan),
        rootJobId: 'job-1',
        attempt: 1,
        status: 'running',
        interpretation: createPlanParams().interpretation,
      },
    ]);

    await expect(repository.persistPlan({ ...params, plan })).resolves.toBe(
      false,
    );
    expect(harnessDomainUnit.createMany).not.toHaveBeenCalled();
    expect(harnessDomainRun.update).not.toHaveBeenCalled();
  });

  it('backfills a missing checkpoint without rewriting an identical plan', async () => {
    const { repository, transaction, harnessDomainUnit, harnessDomainRun } =
      createRepository();
    const params = createPlanParams();
    transaction.$queryRaw.mockResolvedValue([
      {
        planVersion: 1,
        planHash: createDomainPlanHash(params.plan),
        rootJobId: params.rootJobId,
        attempt: params.attempt,
        status: 'running',
        interpretation: null,
      },
    ]);

    await expect(repository.persistPlan(params)).resolves.toBe(true);

    expect(harnessDomainRun.update).toHaveBeenCalledWith({
      where: { requestId: params.requestId },
      data: { interpretation: params.interpretation },
    });
    expect(harnessDomainUnit.createMany).not.toHaveBeenCalled();
  });

  it('rejects a conflicting checkpoint for an identical plan', async () => {
    const { repository, transaction, harnessDomainUnit } = createRepository();
    const params = createPlanParams();
    params.interpretation.inputTokens = 99;
    transaction.$queryRaw.mockResolvedValue([
      {
        planVersion: 1,
        planHash: createDomainPlanHash(params.plan),
        rootJobId: params.rootJobId,
        attempt: params.attempt,
        status: 'running',
        interpretation: createPlanParams().interpretation,
      },
    ]);

    await expect(repository.persistPlan(params)).rejects.toThrow(
      'Harness domain interpretation is already recorded',
    );
    expect(harnessDomainUnit.createMany).not.toHaveBeenCalled();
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
        interpretation: createPlanParams().interpretation,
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
        interpretation: createPlanParams().interpretation,
      }),
    ).rejects.toThrow('Harness domain run does not exist');
  });

  it('rejects plan writes from another root, stale attempt, or terminal run', async () => {
    const { repository, transaction, harnessDomainUnit } = createRepository();
    const params = createPlanParams();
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

  it('restores units, dependencies, and subscriptions in deterministic order', async () => {
    const {
      repository,
      harnessDomainUnit,
      harnessDomainDependency,
      harnessDomainSubscription,
    } = createRepository();

    await repository.listUnits('request-1');
    await repository.listDependencies('request-1');
    await repository.listSubscriptions('request-1');

    expect(harnessDomainUnit.findMany).toHaveBeenCalledWith({
      where: { requestId: 'request-1' },
      orderBy: { position: 'asc' },
    });
    expect(harnessDomainDependency.findMany).toHaveBeenCalledWith({
      where: { requestId: 'request-1' },
      orderBy: [{ producerUnitId: 'asc' }, { consumerUnitId: 'asc' }],
    });
    expect(harnessDomainSubscription.findMany).toHaveBeenCalledWith({
      where: { requestId: 'request-1' },
      orderBy: { subscriptionId: 'asc' },
    });
  });
});
