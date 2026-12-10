import { describe, expect, it, vi } from 'vitest';

import { Prisma } from '../../../../generated/prisma/client.js';

import { createCompletedUnitFixture } from './test-fixtures/create-completed-unit.fixture.js';
import { createHandoffFixture } from './test-fixtures/create-handoff.fixture.js';
import { createOutboxFixture } from './test-fixtures/create-outbox.fixture.js';
import { createUnitCompletionParamsFixture } from './test-fixtures/create-unit-completion-params.fixture.js';
import { DomainUnitCompletionRepository } from './domain-unit-completion.repository.js';
import { HandoffRepository } from './handoff.repository.js';
import { OutboxRepository } from './outbox.repository.js';
import { OutputCommitService } from './output-commit.service.js';
import type { PublicationPrismaService } from './publication-prisma.service.js';
import { UnitCompletionService } from './unit-completion.service.js';

function createService() {
  const transaction = {
    harnessDomainUnit: { updateMany: vi.fn(), findUnique: vi.fn() },
    harnessDomainRun: { findUnique: vi.fn() },
    harnessDomainHandoff: { findUnique: vi.fn(), createMany: vi.fn() },
    harnessDomainOutbox: { findUnique: vi.fn(), createMany: vi.fn() },
  };
  transaction.harnessDomainRun.findUnique.mockResolvedValue({
    rootJobId: 'root-1',
    attempt: 1,
  });
  const prisma = {
    $transaction: vi.fn(
      (operation: (client: Prisma.TransactionClient) => Promise<unknown>) =>
        operation(transaction as unknown as Prisma.TransactionClient),
    ),
  };
  const persistence = {
    transaction: prisma.$transaction,
  } as unknown as PublicationPrismaService;
  const outputs = new OutputCommitService(
    persistence,
    new HandoffRepository(persistence),
    new OutboxRepository(persistence),
  );
  const service = new UnitCompletionService(
    persistence,
    outputs,
    new DomainUnitCompletionRepository(),
  );
  return { service, transaction, prisma };
}

describe('UnitCompletionService', () => {
  it('commits internal execution state and the producer done transition atomically', async () => {
    const { service, transaction, prisma } = createService();
    const params = createUnitCompletionParamsFixture();
    const handoff = createHandoffFixture(params);
    const outbox = createOutboxFixture(params);
    const unit = createCompletedUnitFixture(params);
    transaction.harnessDomainHandoff.createMany.mockResolvedValue({ count: 1 });
    transaction.harnessDomainHandoff.findUnique.mockResolvedValue(handoff);
    transaction.harnessDomainOutbox.createMany.mockResolvedValue({ count: 1 });
    transaction.harnessDomainOutbox.findUnique.mockResolvedValue(outbox);
    transaction.harnessDomainUnit.updateMany.mockResolvedValue({ count: 1 });
    transaction.harnessDomainUnit.findUnique
      .mockResolvedValueOnce({
        ...unit,
        state: 'running',
        outputRef: null,
        executionResult: null,
      })
      .mockResolvedValueOnce(unit);

    const result = await service.commit(params);

    expect(prisma.$transaction).toHaveBeenCalledOnce();
    expect(transaction.harnessDomainUnit.updateMany).toHaveBeenCalledWith({
      where: {
        requestId: 'req-1',
        unitId: 'unit-1',
        domain: 'research',
        state: { in: ['queued', 'running'] },
        executionAttempt: 1,
        outputRef: null,
        run: {
          is: {
            status: 'running',
            rootJobId: 'root-1',
            attempt: 1,
            cancelRequestedAt: null,
          },
        },
      },
      data: {
        state: 'done',
        outputRef: params.envelope.outputRef,
        executionResult: params.snapshot,
        error: null,
      },
    });
    expect(result).toEqual({ created: true, handoff, outbox, unit });
  });

  it('rejects an older worker completion after a newer attempt has started', async () => {
    const { service, transaction } = createService();
    const params = createUnitCompletionParamsFixture();
    const current = {
      ...createCompletedUnitFixture(params),
      state: 'running',
      executionAttempt: 2,
      outputRef: null,
      executionResult: null,
    };
    transaction.harnessDomainHandoff.createMany.mockResolvedValue({ count: 1 });
    transaction.harnessDomainHandoff.findUnique.mockResolvedValue(
      createHandoffFixture(params),
    );
    transaction.harnessDomainOutbox.createMany.mockResolvedValue({ count: 1 });
    transaction.harnessDomainOutbox.findUnique.mockResolvedValue(
      createOutboxFixture(params),
    );
    transaction.harnessDomainUnit.findUnique.mockResolvedValue(current);
    transaction.harnessDomainUnit.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.commit(params)).rejects.toThrow(
      'Harness domain unit completion conflicts with producer unit-1',
    );
    expect(transaction.harnessDomainUnit.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({ executionAttempt: 1 }),
      data: expect.objectContaining({ state: 'done' }),
    });
  });

  it('acknowledges an identical completed unit without rewriting output claims', async () => {
    const { service, transaction } = createService();
    const params = createUnitCompletionParamsFixture();
    transaction.harnessDomainHandoff.createMany.mockResolvedValue({ count: 0 });
    transaction.harnessDomainHandoff.findUnique.mockResolvedValue(
      createHandoffFixture(params),
    );
    transaction.harnessDomainOutbox.createMany.mockResolvedValue({ count: 0 });
    transaction.harnessDomainOutbox.findUnique.mockResolvedValue(
      createOutboxFixture(params),
    );
    transaction.harnessDomainUnit.updateMany.mockResolvedValue({ count: 0 });
    transaction.harnessDomainUnit.findUnique.mockResolvedValue(
      createCompletedUnitFixture(params),
    );

    await expect(service.commit(params)).resolves.toMatchObject({
      created: false,
      unit: { state: 'done' },
    });
    expect(transaction.harnessDomainHandoff.createMany).not.toHaveBeenCalled();
    expect(transaction.harnessDomainOutbox.createMany).not.toHaveBeenCalled();
    expect(transaction.harnessDomainUnit.updateMany).not.toHaveBeenCalled();
  });

  it.each([
    { rootJobId: 'other-root', attempt: 1 },
    { rootJobId: 'root-1', attempt: 2 },
  ])(
    'rejects stale done replay for $rootJobId attempt $attempt',
    async (run) => {
      const { service, transaction } = createService();
      const params = createUnitCompletionParamsFixture();
      transaction.harnessDomainUnit.findUnique.mockResolvedValue(
        createCompletedUnitFixture(params),
      );
      transaction.harnessDomainRun.findUnique.mockResolvedValue(run);

      await expect(service.commit(params)).rejects.toThrow(
        'Harness domain unit completion is stale for producer unit-1',
      );
      expect(
        transaction.harnessDomainHandoff.createMany,
      ).not.toHaveBeenCalled();
      expect(transaction.harnessDomainUnit.updateMany).not.toHaveBeenCalled();
    },
  );

  it('rejects a concurrent completion loser from a stale attempt', async () => {
    const { service, transaction } = createService();
    const params = createUnitCompletionParamsFixture();
    const unit = createCompletedUnitFixture(params);
    transaction.harnessDomainHandoff.createMany.mockResolvedValue({ count: 0 });
    transaction.harnessDomainHandoff.findUnique.mockResolvedValue(
      createHandoffFixture(params),
    );
    transaction.harnessDomainOutbox.createMany.mockResolvedValue({ count: 0 });
    transaction.harnessDomainOutbox.findUnique.mockResolvedValue(
      createOutboxFixture(params),
    );
    transaction.harnessDomainUnit.updateMany.mockResolvedValue({ count: 0 });
    transaction.harnessDomainUnit.findUnique
      .mockResolvedValueOnce({
        ...unit,
        state: 'running',
        outputRef: null,
        executionResult: null,
      })
      .mockResolvedValueOnce(unit);
    transaction.harnessDomainRun.findUnique.mockResolvedValue({
      rootJobId: 'root-1',
      attempt: 2,
    });

    await expect(service.commit(params)).rejects.toThrow(
      'Harness domain unit completion is stale for producer unit-1',
    );
  });

  it('accepts a matching concurrent first-commit loser', async () => {
    const { service, transaction } = createService();
    const params = createUnitCompletionParamsFixture();
    const unit = createCompletedUnitFixture(params);
    transaction.harnessDomainHandoff.createMany.mockResolvedValue({ count: 0 });
    transaction.harnessDomainHandoff.findUnique.mockResolvedValue(
      createHandoffFixture(params),
    );
    transaction.harnessDomainOutbox.createMany.mockResolvedValue({ count: 0 });
    transaction.harnessDomainOutbox.findUnique.mockResolvedValue(
      createOutboxFixture(params),
    );
    transaction.harnessDomainUnit.updateMany.mockResolvedValue({ count: 0 });
    transaction.harnessDomainUnit.findUnique
      .mockResolvedValueOnce({
        ...unit,
        state: 'running',
        outputRef: null,
        executionResult: null,
      })
      .mockResolvedValueOnce(unit);

    await expect(service.commit(params)).resolves.toMatchObject({
      created: false,
      unit: { state: 'done' },
    });
    expect(transaction.harnessDomainRun.findUnique).toHaveBeenCalledOnce();
  });

  it('rejects conflicting internal results even when public output matches', async () => {
    const { service, transaction } = createService();
    const params = createUnitCompletionParamsFixture();
    const conflicting = structuredClone(params.snapshot);
    conflicting.result.toolResults[0].result = { source: 'changed' };
    transaction.harnessDomainHandoff.createMany.mockResolvedValue({ count: 0 });
    transaction.harnessDomainHandoff.findUnique.mockResolvedValue(
      createHandoffFixture(params),
    );
    transaction.harnessDomainOutbox.createMany.mockResolvedValue({ count: 0 });
    transaction.harnessDomainOutbox.findUnique.mockResolvedValue(
      createOutboxFixture(params),
    );
    transaction.harnessDomainUnit.updateMany.mockResolvedValue({ count: 0 });
    transaction.harnessDomainUnit.findUnique.mockResolvedValue(
      createCompletedUnitFixture(params, conflicting),
    );

    await expect(service.commit(params)).rejects.toThrow(
      'Harness domain unit completion conflicts with producer unit-1',
    );
  });

  it('rejects a done-unit replay when its durable output is incomplete', async () => {
    const { service, transaction } = createService();
    const params = createUnitCompletionParamsFixture();
    transaction.harnessDomainUnit.findUnique.mockResolvedValue(
      createCompletedUnitFixture(params),
    );
    transaction.harnessDomainHandoff.findUnique.mockResolvedValue(null);
    transaction.harnessDomainOutbox.findUnique.mockResolvedValue(
      createOutboxFixture(params),
    );

    await expect(service.commit(params)).rejects.toThrow(
      'Harness domain unit completion replay is incomplete for unit-1',
    );
    expect(transaction.harnessDomainHandoff.createMany).not.toHaveBeenCalled();
    expect(transaction.harnessDomainOutbox.createMany).not.toHaveBeenCalled();
  });

  it('rejects snapshot/event drift before starting a transaction', async () => {
    const { service, prisma } = createService();
    const params = createUnitCompletionParamsFixture();
    params.snapshot.event.eventId = 'other-event';

    await expect(service.commit(params)).rejects.toThrow(
      'Harness domain execution snapshot conflicts with event',
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
