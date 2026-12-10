import type { Queue } from 'bullmq';
import { describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../../../generated/prisma/client.js';
import type { RunPrismaService } from '../../runs/persistence/run-prisma.service.js';
import type { DomainUnitClaimRepository } from '../../runs/units/domain-unit-claim.repository.js';

import { DomainUnitDispatchService } from './domain-unit-dispatch.service.js';

const PARAMS = {
  requestId: 'request-1',
  rootJobId: 'root-1',
  unitId: 'research-1',
  activation: 'classifier',
} as const;

function createUnit(overrides: Record<string, unknown> = {}) {
  return {
    requestId: 'request-1',
    unitId: 'research-1',
    activation: 'classifier',
    required: true,
    state: 'pending',
    childJobId: null,
    dispatchedAt: null,
    outputRef: null,
    error: null,
    ...overrides,
  };
}

function createServices() {
  const run = {
    requestId: 'request-1',
    rootJobId: 'root-1',
    attempt: 1,
    status: 'running',
    cancelRequestedAt: null as Date | null,
  };
  const unit = createUnit();
  const transaction = {
    $queryRaw: vi.fn().mockResolvedValue([run]),
    harnessDomainUnit: {
      findUnique: vi.fn().mockResolvedValue(unit),
      findMany: vi.fn().mockResolvedValue([]),
    },
    harnessDomainDependency: { findMany: vi.fn().mockResolvedValue([]) },
    harnessDomainSubscription: { findMany: vi.fn().mockResolvedValue([]) },
  };
  const persistence = {
    transaction: vi.fn(
      (operation: (client: Prisma.TransactionClient) => Promise<unknown>) =>
        operation(transaction as unknown as Prisma.TransactionClient),
    ),
  };
  const claims = {
    claimPendingUnitIn: vi.fn().mockResolvedValue({
      requestId: 'request-1',
      unitId: 'research-1',
      childJobId: 'child-1',
    }),
    markDispatched: vi.fn().mockResolvedValue('confirmed'),
  };
  const queue = {
    qualifiedName: 'bull:harness',
    add: vi.fn().mockResolvedValue({ id: 'child-1' }),
  };
  const service = new DomainUnitDispatchService(
    queue as unknown as Queue,
    persistence as unknown as RunPrismaService,
    claims as unknown as DomainUnitClaimRepository,
  );
  return { service, run, unit, transaction, persistence, claims, queue };
}

describe('DomainUnitDispatchService', () => {
  it('claims and attaches required work with continue-on-failure', async () => {
    const { service, claims, queue } = createServices();

    await expect(service.ensureEligible(PARAMS)).resolves.toEqual({
      status: 'dispatched',
      childJobId: 'child-1',
    });
    expect(claims.claimPendingUnitIn).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({ ...PARAMS, required: true, attempt: 1 }),
    );
    expect(queue.add).toHaveBeenCalledWith(
      'domain-unit',
      {
        kind: 'domain-unit',
        requestId: 'request-1',
        rootJobId: 'root-1',
        unitId: 'research-1',
        attempt: 1,
      },
      {
        jobId: 'child-1',
        parent: { id: 'root-1', queue: 'bull:harness' },
        continueParentOnFailure: true,
      },
    );
    expect(claims.markDispatched).toHaveBeenCalledWith({
      requestId: 'request-1',
      rootJobId: 'root-1',
      attempt: 1,
      unitId: 'research-1',
      childJobId: 'child-1',
    });
  });

  it('validates the child identity before opening the claim transaction', async () => {
    const { service, persistence, claims, queue } = createServices();

    await expect(
      service.ensureEligible({ ...PARAMS, unitId: '' }),
    ).rejects.toThrow();
    expect(persistence.transaction).not.toHaveBeenCalled();
    expect(claims.claimPendingUnitIn).not.toHaveBeenCalled();
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('does not claim or enqueue work after durable cancellation', async () => {
    const { service, run, claims, queue } = createServices();
    run.cancelRequestedAt = new Date();

    await expect(service.ensureEligible(PARAMS)).resolves.toEqual({
      status: 'skipped',
    });
    expect(claims.claimPendingUnitIn).not.toHaveBeenCalled();
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('defers a pending typed consumer until its output reference is joined', async () => {
    const { service, transaction, claims, queue } = createServices();
    transaction.harnessDomainDependency.findMany.mockResolvedValue([
      { producerUnitId: 'vision-1', outputRef: null },
    ]);
    transaction.harnessDomainUnit.findMany.mockResolvedValue([
      { unitId: 'vision-1', state: 'done', outputRef: 'vision-ref' },
    ]);
    transaction.harnessDomainSubscription.findMany.mockResolvedValue([
      { producerUnitId: 'vision-1' },
    ]);

    await expect(service.ensureEligible(PARAMS)).resolves.toEqual({
      status: 'deferred',
    });
    expect(claims.claimPendingUnitIn).not.toHaveBeenCalled();
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('dispatches a control-only consumer after its producer completes', async () => {
    const { service, transaction, claims, queue } = createServices();
    transaction.harnessDomainDependency.findMany.mockResolvedValue([
      { producerUnitId: 'upstream-1', outputRef: null },
    ]);
    transaction.harnessDomainUnit.findMany.mockResolvedValue([
      { unitId: 'upstream-1', state: 'done', outputRef: 'upstream-ref' },
    ]);

    await expect(service.ensureEligible(PARAMS)).resolves.toEqual({
      status: 'dispatched',
      childJobId: 'child-1',
    });
    expect(claims.claimPendingUnitIn).toHaveBeenCalled();
    expect(queue.add).toHaveBeenCalled();
  });

  it('dispatches a typed consumer with its exact joined output reference', async () => {
    const { service, transaction, claims, queue } = createServices();
    transaction.harnessDomainDependency.findMany.mockResolvedValue([
      { producerUnitId: 'vision-1', outputRef: 'vision-ref' },
    ]);
    transaction.harnessDomainUnit.findMany.mockResolvedValue([
      { unitId: 'vision-1', state: 'done', outputRef: 'vision-ref' },
    ]);
    transaction.harnessDomainSubscription.findMany.mockResolvedValue([
      { producerUnitId: 'vision-1' },
    ]);

    await expect(service.ensureEligible(PARAMS)).resolves.toEqual({
      status: 'dispatched',
      childJobId: 'child-1',
    });
    expect(claims.claimPendingUnitIn).toHaveBeenCalled();
    expect(queue.add).toHaveBeenCalled();
  });

  it('reuses the claimed identity after uncertain queue insertion', async () => {
    const { service, transaction, claims, queue } = createServices();
    transaction.harnessDomainUnit.findUnique.mockResolvedValue(
      createUnit({
        state: 'queued',
        childJobId: 'child-1',
        dispatchedAt: null,
      }),
    );

    await expect(service.ensureEligible(PARAMS)).resolves.toEqual({
      status: 'dispatched',
      childJobId: 'child-1',
    });
    expect(claims.claimPendingUnitIn).not.toHaveBeenCalled();
    expect(queue.add).toHaveBeenCalledWith(
      'domain-unit',
      expect.any(Object),
      expect.objectContaining({ jobId: 'child-1' }),
    );
    expect(claims.markDispatched).toHaveBeenCalledTimes(1);
  });

  it('does not reinsert an already confirmed running child', async () => {
    const { service, transaction, queue } = createServices();
    transaction.harnessDomainUnit.findUnique.mockResolvedValue(
      createUnit({
        state: 'running',
        childJobId: 'child-1',
        dispatchedAt: new Date(),
      }),
    );

    await expect(service.ensureEligible(PARAMS)).resolves.toEqual({
      status: 'running',
      childJobId: 'child-1',
    });
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('detaches reactive work and permits the same completed root generation', async () => {
    const { service, run, transaction, queue } = createServices();
    run.status = 'completed';
    transaction.harnessDomainUnit.findUnique.mockResolvedValue(
      createUnit({
        required: false,
        activation: 'subscription',
        state: 'queued',
        childJobId: 'child-1',
        dispatchedAt: null,
      }),
    );

    await expect(
      service.ensureEligible({ ...PARAMS, activation: 'subscription' }),
    ).resolves.toEqual({ status: 'dispatched', childJobId: 'child-1' });
    expect(queue.add).toHaveBeenCalledWith('domain-unit', expect.any(Object), {
      jobId: 'child-1',
    });
  });

  it.each([
    { state: 'done', status: 'done' },
    { state: 'cancelled', status: 'skipped' },
    { state: 'skipped', status: 'skipped' },
  ])(
    'returns settled $state required work after parent completion',
    async ({ state, status }) => {
      const { service, run, transaction, queue } = createServices();
      run.status = 'completed';
      transaction.harnessDomainUnit.findUnique.mockResolvedValue(
        createUnit({ state, childJobId: 'child-1' }),
      );

      await expect(service.ensureEligible(PARAMS)).resolves.toEqual({
        status,
        childJobId: 'child-1',
      });
      expect(queue.add).not.toHaveBeenCalled();
    },
  );

  it('preserves the required unit error after parent completion', async () => {
    const { service, run, transaction, queue } = createServices();
    run.status = 'completed';
    transaction.harnessDomainUnit.findUnique.mockResolvedValue(
      createUnit({ state: 'error', error: 'provider unavailable' }),
    );

    await expect(service.ensureEligible(PARAMS)).rejects.toThrow(
      'Harness domain unit research-1 failed: provider unavailable',
    );
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('rejects required dispatch after parent completion', async () => {
    const { service, run, queue } = createServices();
    run.status = 'completed';

    await expect(service.ensureEligible(PARAMS)).rejects.toThrow(
      'Required domain unit cannot dispatch after parent completion',
    );
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('leaves a rejected insertion for fenced consumption or cancellation recovery', async () => {
    const { service, claims, queue } = createServices();
    const job = { id: 'child-1', remove: vi.fn() };
    queue.add.mockResolvedValue(job);
    claims.markDispatched.mockResolvedValue('rejected');

    await expect(service.ensureEligible(PARAMS)).resolves.toEqual({
      status: 'skipped',
      childJobId: 'child-1',
    });
    expect(job.remove).not.toHaveBeenCalled();
  });

  it('leaves queue state untouched when confirmation fails unexpectedly', async () => {
    const { service, claims, queue } = createServices();
    const error = new Error('confirmation failed');
    const job = { id: 'child-1', remove: vi.fn() };
    queue.add.mockResolvedValue(job);
    claims.markDispatched.mockRejectedValue(error);

    await expect(service.ensureEligible(PARAMS)).rejects.toBe(error);
    expect(job.remove).not.toHaveBeenCalled();
  });

  it('leaves dispatch unconfirmed when BullMQ insertion fails', async () => {
    const { service, claims, queue } = createServices();
    const error = new Error('queue unavailable');
    queue.add.mockRejectedValue(error);

    await expect(service.ensureEligible(PARAMS)).rejects.toBe(error);
    expect(claims.markDispatched).not.toHaveBeenCalled();
  });
});
