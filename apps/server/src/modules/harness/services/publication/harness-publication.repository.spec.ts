import { describe, expect, it, vi } from 'vitest';

import {
  type HarnessDomainHandoff,
  type HarnessDomainOutbox,
  Prisma,
} from '../../../../generated/prisma/client.js';

import { HarnessPublicationRepository } from './harness-publication.repository.js';
import type { CommitHarnessDomainOutputParams } from './harness-publication.repository.types.js';

function createParams(): CommitHarnessDomainOutputParams {
  return {
    envelope: {
      eventId: 'req-1:unit-1:research.result:v1',
      requestId: 'req-1',
      unitId: 'unit-1',
      domain: 'research',
      outputType: 'research.result',
      schemaVersion: 1,
      outputRef: 'req-1/unit-1/research.result',
      occurredAt: '2026-12-09T09:59:59.000Z',
      createdAt: '2026-12-09T10:00:00.000Z',
      expiresAt: '2026-12-10T10:00:00.000Z',
    },
    payload: { sources: [] },
    rootJobId: 'root-1',
    sessionId: 'session-1',
    conversationId: 'conversation-1',
  };
}

function createHandoff(
  params: CommitHarnessDomainOutputParams,
): HarnessDomainHandoff {
  return {
    requestId: params.envelope.requestId,
    producerUnitId: params.envelope.unitId,
    producerDomain: params.envelope.domain,
    outputType: params.envelope.outputType,
    schemaVersion: params.envelope.schemaVersion,
    outputRef: params.envelope.outputRef,
    sessionId: params.sessionId ?? null,
    conversationId: params.conversationId ?? null,
    payload: params.payload as Prisma.JsonValue,
    createdAt: new Date(params.envelope.createdAt),
    expiresAt: new Date(params.envelope.expiresAt),
  };
}

function createOutbox(
  params: CommitHarnessDomainOutputParams,
): HarnessDomainOutbox {
  return {
    eventId: params.envelope.eventId,
    requestId: params.envelope.requestId,
    rootJobId: params.rootJobId,
    handoffRef: params.envelope.outputRef,
    dispatchJobId: null,
    envelope: params.envelope as Prisma.JsonValue,
    publishedAt: null,
    failedAt: null,
    lastError: null,
    createdAt: new Date(params.envelope.createdAt),
  };
}

function createRepository() {
  const transaction = {
    harnessDomainHandoff: {
      findUnique: vi.fn(),
      createMany: vi.fn(),
    },
    harnessDomainOutbox: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      createMany: vi.fn(),
      updateMany: vi.fn(),
    },
  };
  const prisma = {
    $transaction: vi.fn(
      (operation: (client: Prisma.TransactionClient) => Promise<unknown>) =>
        operation(transaction as unknown as Prisma.TransactionClient),
    ),
    harnessDomainHandoff: {
      findFirst: vi.fn(),
      deleteMany: vi.fn(),
    },
    harnessDomainOutbox: {
      findMany: vi.fn(),
      updateMany: vi.fn(),
    },
  };
  const repository = new HarnessPublicationRepository({
    url: 'postgresql://test',
    failed: { retainAmount: 1, maxAgeMs: 0 },
    cleared: { retainAmount: 1, maxAgeMs: 0 },
    removed: { retainAmount: 1, maxAgeMs: 0 },
  });
  Object.assign(repository, { _prisma: prisma });

  return { repository, transaction, prisma };
}

describe('HarnessPublicationRepository', () => {
  it('creates handoff and outbox in one transaction', async () => {
    const { repository, transaction, prisma } = createRepository();
    const params = createParams();
    const handoff = createHandoff(params);
    const outbox = createOutbox(params);
    transaction.harnessDomainHandoff.createMany.mockResolvedValue({ count: 1 });
    transaction.harnessDomainHandoff.findUnique.mockResolvedValue(handoff);
    transaction.harnessDomainOutbox.createMany.mockResolvedValue({ count: 1 });
    transaction.harnessDomainOutbox.findUnique.mockResolvedValue(outbox);

    const result = await repository.commit(params);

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
    const { repository, transaction } = createRepository();
    const original = createParams();
    const handoff = createHandoff(original);
    const outbox = createOutbox(original);
    transaction.harnessDomainHandoff.createMany.mockResolvedValue({ count: 0 });
    transaction.harnessDomainOutbox.createMany.mockResolvedValue({ count: 0 });
    transaction.harnessDomainHandoff.findUnique.mockResolvedValue(handoff);
    transaction.harnessDomainOutbox.findUnique.mockResolvedValue(outbox);
    const replay = createParams();
    replay.envelope.createdAt = '2026-12-09T11:00:00.000Z';
    replay.envelope.expiresAt = '2026-12-11T11:00:00.000Z';

    const result = await repository.commit(replay);

    expect(result).toEqual({ created: false, handoff, outbox });
  });

  it('rejects a conflicting replay without changing records', async () => {
    const { repository, transaction } = createRepository();
    const params = createParams();
    transaction.harnessDomainHandoff.createMany.mockResolvedValue({ count: 0 });
    transaction.harnessDomainHandoff.findUnique.mockResolvedValue(
      createHandoff(params),
    );

    await expect(
      repository.commit({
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
    const { repository, transaction } = createRepository();
    const original = createParams();
    const conflict = createParams();
    mutate(conflict);
    transaction.harnessDomainHandoff.createMany.mockResolvedValue({ count: 0 });
    transaction.harnessDomainOutbox.createMany.mockResolvedValue({ count: 0 });
    transaction.harnessDomainHandoff.findUnique.mockResolvedValue(
      createHandoff(original),
    );
    transaction.harnessDomainOutbox.findUnique.mockResolvedValue(
      createOutbox(original),
    );

    await expect(repository.commit(conflict)).rejects.toThrow('conflicts');
  });

  it('applies the strict expiration boundary to reference reads', async () => {
    const { repository, prisma } = createRepository();
    const now = new Date('2026-12-10T10:00:00.000Z');
    prisma.harnessDomainHandoff.findFirst.mockResolvedValue(null);

    await repository.findHandoff({
      requestId: 'req-1',
      outputRef: 'req-1/unit-1/research.result',
      now,
    });

    expect(prisma.harnessDomainHandoff.findFirst).toHaveBeenCalledWith({
      where: {
        requestId: 'req-1',
        outputRef: 'req-1/unit-1/research.result',
        expiresAt: { gt: now },
      },
    });
  });

  it('applies exact producer identity and expiration to dependency reads', async () => {
    const { repository, prisma } = createRepository();
    const now = new Date('2026-12-10T10:00:00.000Z');
    prisma.harnessDomainHandoff.findFirst.mockResolvedValue(null);

    await repository.findProducerHandoff({
      requestId: 'req-1',
      producerUnitId: 'unit-1',
      outputType: 'research.result',
      schemaVersion: 1,
      now,
    });

    expect(prisma.harnessDomainHandoff.findFirst).toHaveBeenCalledWith({
      where: {
        requestId: 'req-1',
        producerUnitId: 'unit-1',
        outputType: 'research.result',
        schemaVersion: 1,
        expiresAt: { gt: now },
      },
    });
  });

  it('reads a bounded ordered batch without terminal publication outcomes', async () => {
    const { repository, prisma } = createRepository();
    prisma.harnessDomainOutbox.findMany.mockResolvedValue([]);

    await repository.listUnpublished(100);

    expect(prisma.harnessDomainOutbox.findMany).toHaveBeenCalledWith({
      where: { publishedAt: null, failedAt: null },
      orderBy: { createdAt: 'asc' },
      take: 100,
    });
  });

  it('records actual queue acceptance only for an unresolved event', async () => {
    const { repository, prisma } = createRepository();
    const publishedAt = new Date('2026-12-09T12:00:00.000Z');
    prisma.harnessDomainOutbox.updateMany.mockResolvedValue({ count: 1 });

    await expect(
      repository.markPublished({
        eventId: 'event-1',
        dispatchJobId: 'output-dispatch-job-1',
        publishedAt,
      }),
    ).resolves.toBe(true);

    expect(prisma.harnessDomainOutbox.updateMany).toHaveBeenCalledWith({
      where: { eventId: 'event-1', publishedAt: null, failedAt: null },
      data: {
        dispatchJobId: 'output-dispatch-job-1',
        publishedAt,
        lastError: null,
      },
    });
  });

  it('treats a concurrent publication transition as already handled', async () => {
    const { repository, prisma } = createRepository();
    prisma.harnessDomainOutbox.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      repository.markPublished({
        eventId: 'event-1',
        dispatchJobId: 'output-dispatch-job-1',
        publishedAt: new Date(),
      }),
    ).resolves.toBe(false);
  });

  it('marks only permanent pre-publication failures', async () => {
    const { repository, prisma } = createRepository();
    const failedAt = new Date('2026-12-09T12:00:00.000Z');
    prisma.harnessDomainOutbox.updateMany.mockResolvedValue({ count: 1 });

    await expect(
      repository.markFailed({
        eventId: 'event-1',
        failedAt,
        error: 'Harness domain output expired before publication',
      }),
    ).resolves.toBe(true);

    expect(prisma.harnessDomainOutbox.updateMany).toHaveBeenCalledWith({
      where: { eventId: 'event-1', publishedAt: null, failedAt: null },
      data: {
        failedAt,
        lastError: 'Harness domain output expired before publication',
      },
    });
  });

  it('deletes expired records only after a terminal publication outcome', async () => {
    const { repository, prisma } = createRepository();
    const now = new Date('2026-12-10T10:00:00.000Z');
    prisma.harnessDomainHandoff.deleteMany.mockResolvedValue({ count: 2 });

    await expect(repository.deleteExpired(now)).resolves.toBe(2);
    expect(prisma.harnessDomainHandoff.deleteMany).toHaveBeenCalledWith({
      where: {
        expiresAt: { lte: now },
        outbox: {
          is: {
            OR: [{ publishedAt: { not: null } }, { failedAt: { not: null } }],
          },
        },
      },
    });
  });
});
