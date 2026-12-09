import { describe, expect, it, vi } from 'vitest';

import { OutboxRepository } from './outbox.repository.js';
import type { PublicationPrismaService } from './publication-prisma.service.js';

function createRepository() {
  const prisma = {
    harnessDomainOutbox: { findMany: vi.fn(), updateMany: vi.fn() },
  };
  const persistence = { client: prisma } as unknown as PublicationPrismaService;
  return { repository: new OutboxRepository(persistence), prisma };
}

describe('OutboxRepository', () => {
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
        rootJobId: 'root-1',
        dispatchJobId: 'output-dispatch-job-1',
        publishedAt,
      }),
    ).resolves.toBe(true);

    expect(prisma.harnessDomainOutbox.updateMany).toHaveBeenCalledWith({
      where: {
        eventId: 'event-1',
        rootJobId: 'root-1',
        publishedAt: null,
        failedAt: null,
      },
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
        rootJobId: 'root-1',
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
        rootJobId: 'root-1',
        failedAt,
        error: 'Harness domain output expired before publication',
      }),
    ).resolves.toBe(true);

    expect(prisma.harnessDomainOutbox.updateMany).toHaveBeenCalledWith({
      where: {
        eventId: 'event-1',
        rootJobId: 'root-1',
        publishedAt: null,
        failedAt: null,
      },
      data: {
        failedAt,
        lastError: 'Harness domain output expired before publication',
      },
    });
  });
});
