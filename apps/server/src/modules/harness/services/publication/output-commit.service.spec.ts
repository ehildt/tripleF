import { describe, expect, it, vi } from 'vitest';

import { Prisma } from '../../../../generated/prisma/client.js';

import { createHandoffFixture } from './test-fixtures/create-handoff.fixture.js';
import { createOutboxFixture } from './test-fixtures/create-outbox.fixture.js';
import { createOutputCommitParamsFixture } from './test-fixtures/create-output-commit-params.fixture.js';
import { HandoffRepository } from './handoff.repository.js';
import { OutboxRepository } from './outbox.repository.js';
import { OutputCommitService } from './output-commit.service.js';
import type { CommitHarnessDomainOutputParams } from './output-commit.service.types.js';
import type { PublicationPrismaService } from './publication-prisma.service.js';

function createService() {
  const transaction = {
    harnessDomainHandoff: { findUnique: vi.fn(), createMany: vi.fn() },
    harnessDomainOutbox: { findUnique: vi.fn(), createMany: vi.fn() },
  };
  const prisma = {
    $transaction: vi.fn(
      (operation: (client: Prisma.TransactionClient) => Promise<unknown>) =>
        operation(transaction as unknown as Prisma.TransactionClient),
    ),
  };
  const persistence = {
    transaction: prisma.$transaction,
  } as unknown as PublicationPrismaService;
  const service = new OutputCommitService(
    persistence,
    new HandoffRepository(persistence),
    new OutboxRepository(persistence),
  );
  return { service, transaction, prisma };
}

describe('OutputCommitService', () => {
  it('creates handoff and outbox in one transaction', async () => {
    const { service, transaction, prisma } = createService();
    const params = createOutputCommitParamsFixture();
    const handoff = createHandoffFixture(params);
    const outbox = createOutboxFixture(params);
    transaction.harnessDomainHandoff.createMany.mockResolvedValue({ count: 1 });
    transaction.harnessDomainHandoff.findUnique.mockResolvedValue(handoff);
    transaction.harnessDomainOutbox.createMany.mockResolvedValue({ count: 1 });
    transaction.harnessDomainOutbox.findUnique.mockResolvedValue(outbox);

    const result = await service.commit(params);

    expect(prisma.$transaction).toHaveBeenCalledOnce();
    expect(transaction.harnessDomainHandoff.createMany).toHaveBeenCalledWith({
      data: expect.objectContaining({
        requestId: 'req-1',
        producerUnitId: 'unit-1',
        outputRef: 'req-1/unit-1/research.result',
        payload: { sources: [] },
      }),
      skipDuplicates: true,
    });
    expect(transaction.harnessDomainOutbox.createMany).toHaveBeenCalledWith({
      data: expect.objectContaining({
        eventId: params.envelope.eventId,
        rootJobId: 'root-1',
        handoffRef: params.envelope.outputRef,
      }),
      skipDuplicates: true,
    });
    expect(result).toEqual({ created: true, handoff, outbox });
  });

  it('returns matching existing state without extending retention or rewriting claims', async () => {
    const { service, transaction } = createService();
    const original = createOutputCommitParamsFixture();
    const handoff = createHandoffFixture(original);
    const outbox = createOutboxFixture(original);
    transaction.harnessDomainHandoff.createMany.mockResolvedValue({ count: 0 });
    transaction.harnessDomainOutbox.createMany.mockResolvedValue({ count: 0 });
    transaction.harnessDomainHandoff.findUnique.mockResolvedValue(handoff);
    transaction.harnessDomainOutbox.findUnique.mockResolvedValue(outbox);
    const replay = createOutputCommitParamsFixture();
    replay.envelope.createdAt = '2026-12-09T11:00:00.000Z';
    replay.envelope.expiresAt = '2026-12-11T11:00:00.000Z';

    const result = await service.commit(replay);

    expect(result).toEqual({ created: false, handoff, outbox });
  });

  it('rejects a conflicting replay without changing records', async () => {
    const { service, transaction } = createService();
    const params = createOutputCommitParamsFixture();
    transaction.harnessDomainHandoff.createMany.mockResolvedValue({ count: 0 });
    transaction.harnessDomainHandoff.findUnique.mockResolvedValue(
      createHandoffFixture(params),
    );

    await expect(
      service.commit({
        ...params,
        payload: { sources: [{ title: 'other' }] },
      }),
    ).rejects.toThrow('handoff conflicts');

    expect(transaction.harnessDomainOutbox.createMany).not.toHaveBeenCalled();
  });

  it.each([
    {
      name: 'session scope',
      mutate: (params: CommitHarnessDomainOutputParams) => {
        params.sessionId = 'other-session';
      },
    },
    {
      name: 'conversation scope',
      mutate: (params: CommitHarnessDomainOutputParams) => {
        params.conversationId = 'other-conversation';
      },
    },
    {
      name: 'root identity',
      mutate: (params: CommitHarnessDomainOutputParams) => {
        params.rootJobId = 'other-root';
      },
    },
    {
      name: 'producer domain',
      mutate: (params: CommitHarnessDomainOutputParams) => {
        params.envelope.domain = 'vision';
      },
    },
    {
      name: 'production timestamp',
      mutate: (params: CommitHarnessDomainOutputParams) => {
        params.envelope.occurredAt = '2026-12-09T09:00:00.000Z';
      },
    },
  ])('rejects conflicting $name', async ({ mutate }) => {
    const { service, transaction } = createService();
    const original = createOutputCommitParamsFixture();
    const conflict = createOutputCommitParamsFixture();
    mutate(conflict);
    transaction.harnessDomainHandoff.createMany.mockResolvedValue({ count: 0 });
    transaction.harnessDomainOutbox.createMany.mockResolvedValue({ count: 0 });
    transaction.harnessDomainHandoff.findUnique.mockResolvedValue(
      createHandoffFixture(original),
    );
    transaction.harnessDomainOutbox.findUnique.mockResolvedValue(
      createOutboxFixture(original),
    );

    await expect(service.commit(conflict)).rejects.toThrow('conflicts');
  });
});
