import { describe, expect, it, vi } from 'vitest';

import type { RunPrismaService } from '../persistence/run-prisma.service.js';

import { DomainRoutingRepository } from './domain-routing.repository.js';

describe('DomainRoutingRepository', () => {
  it('queries dependencies by producer and subscriptions by exact version', async () => {
    const harnessDomainDependency = { findMany: vi.fn() };
    const harnessDomainSubscription = { findMany: vi.fn() };
    const persistence = {
      client: { harnessDomainDependency, harnessDomainSubscription },
    } as unknown as RunPrismaService;
    const repository = new DomainRoutingRepository(persistence);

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
