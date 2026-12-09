import { describe, expect, it, vi } from 'vitest';

import { createDomainUnitChildJobId } from './create-domain-unit-child-job-id.helper.js';
import { DomainUnitClaimRepository } from './domain-unit-claim.repository.js';
import type { RunPrismaService } from './run-prisma.service.js';

describe('DomainUnitClaimRepository', () => {
  it('allows only one pending-to-queued claim and reserves its child ID', async () => {
    const harnessDomainUnit = { updateMany: vi.fn() };
    harnessDomainUnit.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });
    const persistence = {
      client: { harnessDomainUnit },
    } as unknown as RunPrismaService;
    const repository = new DomainUnitClaimRepository(persistence);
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
});
