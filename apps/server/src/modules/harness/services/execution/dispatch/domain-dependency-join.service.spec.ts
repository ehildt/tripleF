import { describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../../../generated/prisma/client.js';
import type { RunPrismaService } from '../../runs/persistence/run-prisma.service.js';

import { DomainDependencyJoinService } from './domain-dependency-join.service.js';

const OUTPUT_REF = 'request-1/vision-1/vision.result';
const SUBSCRIPTION = {
  subscriptionId: 'subscription-1',
  requestId: 'request-1',
  producerUnitId: 'vision-1',
  consumerUnitId: 'research-1',
  outputType: 'vision.result',
  schemaVersion: 1,
  activation: 'classifier',
  active: true,
  createdAt: new Date('2026-12-09T10:00:00.000Z'),
  updatedAt: new Date('2026-12-09T10:00:00.000Z'),
} as const;
const HANDOFF = {
  requestId: 'request-1',
  producerUnitId: 'vision-1',
  outputType: 'vision.result',
  schemaVersion: 1,
  outputRef: OUTPUT_REF,
  sessionId: 'session-1',
  conversationId: 'conversation-1',
  producerDomain: 'vision',
  payload: { operation: 'describe' } as Prisma.JsonValue,
  createdAt: new Date('2026-12-09T10:00:00.000Z'),
  expiresAt: new Date('2099-12-10T10:00:00.000Z'),
};

function createServices() {
  const run = { rootJobId: 'root-1', status: 'running' };
  const consumer = {
    unitId: 'research-1',
    required: true,
    activation: 'classifier',
  };
  const producer = { state: 'done', outputRef: OUTPUT_REF };
  const dependency = { outputRef: null as string | null };
  const transaction = {
    $queryRaw: vi.fn().mockResolvedValue([run]),
    harnessDomainUnit: {
      findUnique: vi
        .fn()
        .mockResolvedValueOnce(consumer)
        .mockResolvedValueOnce(producer),
    },
    harnessDomainDependency: {
      findUnique: vi.fn().mockResolvedValue(dependency),
      update: vi.fn().mockResolvedValue(dependency),
    },
  };
  const persistence = {
    transaction: vi.fn(
      (operation: (client: Prisma.TransactionClient) => Promise<unknown>) =>
        operation(transaction as unknown as Prisma.TransactionClient),
    ),
  };
  const service = new DomainDependencyJoinService(
    persistence as unknown as RunPrismaService,
  );
  return { service, run, consumer, producer, dependency, transaction };
}

function params() {
  return { subscription: SUBSCRIPTION, handoff: HANDOFF, rootJobId: 'root-1' };
}

describe('DomainDependencyJoinService', () => {
  it('records a validated producer reference before consumer dispatch', async () => {
    const { service, transaction } = createServices();

    await expect(service.record(params())).resolves.toBe(true);
    expect(transaction.harnessDomainDependency.update).toHaveBeenCalledWith({
      where: {
        requestId_producerUnitId_consumerUnitId: {
          requestId: 'request-1',
          producerUnitId: 'vision-1',
          consumerUnitId: 'research-1',
        },
      },
      data: { outputRef: OUTPUT_REF },
    });
  });

  it('treats an identical replay as harmless without rewriting the join', async () => {
    const { service, transaction, dependency } = createServices();
    dependency.outputRef = OUTPUT_REF;

    await expect(service.record(params())).resolves.toBe(true);
    expect(transaction.harnessDomainDependency.update).not.toHaveBeenCalled();
  });

  it('rejects a conflicting producer reference', async () => {
    const { service, dependency } = createServices();
    dependency.outputRef = 'request-1/vision-1/other.result';

    await expect(service.record(params())).rejects.toThrow(
      'Harness domain dependency conflicts',
    );
  });

  it('skips late required joins but permits reactive work on a completed root', async () => {
    const { service, run, transaction } = createServices();
    run.status = 'completed';

    await expect(service.record(params())).resolves.toBe(false);
    expect(transaction.harnessDomainDependency.update).not.toHaveBeenCalled();

    const next = createServices();
    next.run.status = 'completed';
    next.consumer.required = false;
    next.consumer.activation = 'subscription';
    const reactive = {
      subscription: { ...SUBSCRIPTION, activation: 'subscription' as const },
      handoff: HANDOFF,
      rootJobId: 'root-1',
    };
    await expect(next.service.record(reactive)).resolves.toBe(true);
    expect(next.transaction.harnessDomainDependency.update).toHaveBeenCalled();
  });

  it('rejects self-activation', async () => {
    const { service } = createServices();
    await expect(
      service.record({
        ...params(),
        subscription: { ...SUBSCRIPTION, consumerUnitId: 'vision-1' },
      }),
    ).rejects.toThrow('Harness domain subscription is incompatible');
  });

  it('requires the authoritative producer to be done with the same reference', async () => {
    const { service, producer } = createServices();
    producer.state = 'running';

    await expect(service.record(params())).rejects.toThrow(
      'Harness domain producer has not completed',
    );
  });
});
