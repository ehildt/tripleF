import { describe, expect, it, vi } from 'vitest';

import type { RunPrismaService } from '../persistence/run-prisma.service.js';

import { createDomainUnitChildJobId } from './helpers/create-domain-unit-child-job-id.helper.js';
import { DomainUnitClaimRepository } from './domain-unit-claim.repository.js';

function createRepository() {
  const harnessDomainUnit = {
    updateMany: vi.fn(),
    findFirst: vi.fn(),
  };
  const persistence = {
    client: { harnessDomainUnit },
  } as unknown as RunPrismaService;
  return {
    repository: new DomainUnitClaimRepository(persistence),
    harnessDomainUnit,
  };
}

describe('DomainUnitClaimRepository', () => {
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
      required: false,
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
          is: {
            status: { in: ['running', 'completed'] },
            rootJobId: 'job-1',
            attempt: 1,
          },
        },
      },
      data: {
        state: 'queued',
        childJobId: createDomainUnitChildJobId(params),
        queuedAt: expect.any(Date),
      },
    });
  });

  it('confirms queue acceptance only while the claim is current and uncancelled', async () => {
    const { repository, harnessDomainUnit } = createRepository();
    harnessDomainUnit.updateMany.mockResolvedValue({ count: 1 });

    await expect(
      repository.markDispatched({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        unitId: 'obsidian-1',
        childJobId: 'child-1',
      }),
    ).resolves.toBe('confirmed');
    expect(harnessDomainUnit.updateMany).toHaveBeenCalledWith({
      where: {
        requestId: 'request-1',
        unitId: 'obsidian-1',
        childJobId: 'child-1',
        dispatchedAt: null,
        state: { in: ['queued', 'running', 'done'] },
        run: {
          is: {
            rootJobId: 'job-1',
            attempt: 1,
            cancelRequestedAt: null,
          },
        },
      },
      data: { dispatchedAt: expect.any(Date) },
    });
  });

  it('rejects confirmation when the current generation is no longer readable', async () => {
    const { repository, harnessDomainUnit } = createRepository();
    harnessDomainUnit.updateMany.mockResolvedValue({ count: 0 });
    harnessDomainUnit.findFirst.mockResolvedValue(null);

    await expect(
      repository.markDispatched({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 2,
        unitId: 'obsidian-1',
        childJobId: 'child-1',
      }),
    ).resolves.toBe('rejected');
  });

  it('rejects a confirmation cancelled after queue insertion', async () => {
    const { repository, harnessDomainUnit } = createRepository();
    harnessDomainUnit.updateMany.mockResolvedValue({ count: 0 });
    harnessDomainUnit.findFirst.mockResolvedValue({
      childJobId: 'child-1',
      dispatchedAt: null,
      state: 'queued',
      run: { cancelRequestedAt: new Date() },
    });

    await expect(
      repository.markDispatched({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        unitId: 'obsidian-1',
        childJobId: 'child-1',
      }),
    ).resolves.toBe('rejected');
  });

  it('keeps idempotent confirmation for an already dispatched current child', async () => {
    const { repository, harnessDomainUnit } = createRepository();
    harnessDomainUnit.updateMany.mockResolvedValue({ count: 0 });
    harnessDomainUnit.findFirst.mockResolvedValue({
      childJobId: 'child-1',
      dispatchedAt: new Date(),
      state: 'running',
      run: { cancelRequestedAt: null },
    });

    await expect(
      repository.markDispatched({
        requestId: 'request-1',
        rootJobId: 'job-1',
        attempt: 1,
        unitId: 'obsidian-1',
        childJobId: 'child-1',
      }),
    ).resolves.toBe('confirmed');
  });
});
