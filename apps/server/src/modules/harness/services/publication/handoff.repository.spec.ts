import { describe, expect, it, vi } from 'vitest';

import { HandoffRepository } from './handoff.repository.js';
import type { PublicationPrismaService } from './publication-prisma.service.js';

function createRepository() {
  const prisma = {
    harnessDomainHandoff: { findFirst: vi.fn(), deleteMany: vi.fn() },
  };
  const persistence = { client: prisma } as unknown as PublicationPrismaService;
  return { repository: new HandoffRepository(persistence), prisma };
}

describe('HandoffRepository', () => {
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
