import type { Job } from 'bullmq';
import { describe, expect, it, vi } from 'vitest';

import type { HandoffRepository } from '../../publication/handoff.repository.js';
import type { OutboxRepository } from '../../publication/outbox.repository.js';
import type { DomainRoutingRepository } from '../../runs/routing/domain-routing.repository.js';

import type { DomainDependencyJoinService } from './domain-dependency-join.service.js';
import type { DomainUnitDispatchService } from './domain-unit-dispatch.service.js';
import { OutputDispatchService } from './output-dispatch.service.js';

const ENVELOPE = {
  eventId: 'event-1',
  requestId: 'request-1',
  unitId: 'vision-1',
  domain: 'vision',
  outputType: 'vision.result',
  schemaVersion: 1,
  outputRef: 'request-1/vision-1/vision.result',
  occurredAt: '2026-12-09T09:00:00.000Z',
  createdAt: '2026-12-09T10:00:00.000Z',
  expiresAt: '2099-12-10T10:00:00.000Z',
};

const SUBSCRIPTION = {
  subscriptionId: 'subscription-1',
  requestId: 'request-1',
  producerUnitId: 'vision-1',
  consumerUnitId: 'research-1',
  outputType: 'vision.result',
  schemaVersion: 1,
  activation: 'classifier',
  active: true,
};

function createJob(id = 'dispatch-1'): Job<unknown> {
  return {
    id,
    data: {
      kind: 'output-dispatch',
      requestId: 'request-1',
      rootJobId: 'root-1',
      eventId: 'event-1',
      producerUnitId: 'vision-1',
      outputType: 'vision.result',
      schemaVersion: 1,
      outputRef: ENVELOPE.outputRef,
    },
  } as unknown as Job<unknown>;
}

function createServices() {
  const handoff = {
    requestId: 'request-1',
    producerUnitId: 'vision-1',
    outputType: 'vision.result',
    schemaVersion: 1,
    outputRef: ENVELOPE.outputRef,
  };
  const committed = {
    eventId: 'event-1',
    requestId: 'request-1',
    rootJobId: 'root-1',
    handoffRef: ENVELOPE.outputRef,
    dispatchJobId: 'dispatch-1',
    envelope: ENVELOPE,
  };
  const handoffs = { findHandoff: vi.fn().mockResolvedValue(handoff) };
  const outbox = { findByEventId: vi.fn().mockResolvedValue(committed) };
  const routing = {
    listActiveSubscriptions: vi.fn().mockResolvedValue([SUBSCRIPTION]),
  };
  const joins = { record: vi.fn().mockResolvedValue(true) };
  const dispatch = {
    ensureEligible: vi.fn().mockResolvedValue({
      status: 'dispatched',
      childJobId: 'child-1',
    }),
  };
  const service = new OutputDispatchService(
    handoffs as unknown as HandoffRepository,
    outbox as unknown as OutboxRepository,
    routing as unknown as DomainRoutingRepository,
    joins as unknown as DomainDependencyJoinService,
    dispatch as unknown as DomainUnitDispatchService,
  );
  return {
    service,
    handoff,
    committed,
    handoffs,
    outbox,
    routing,
    joins,
    dispatch,
  };
}

describe('OutputDispatchService', () => {
  it('joins exact-version subscriptions and dispatches each ready consumer', async () => {
    const { service, handoff, joins, dispatch } = createServices();

    await expect(service.execute(createJob())).resolves.toEqual({
      requestId: 'request-1',
      eventId: 'event-1',
      outputRef: ENVELOPE.outputRef,
      matched: 1,
      dispatched: 1,
    });
    expect(joins.record).toHaveBeenCalledWith({
      subscription: SUBSCRIPTION,
      handoff,
      rootJobId: 'root-1',
    });
    expect(dispatch.ensureEligible).toHaveBeenCalledWith({
      requestId: 'request-1',
      rootJobId: 'root-1',
      unitId: 'research-1',
      activation: 'classifier',
    });
  });

  it('validates the committed event identity against the actual queue job', async () => {
    const { service, routing } = createServices();

    await expect(
      service.execute(createJob('another-dispatch')),
    ).rejects.toThrow('Harness domain output identity mismatch');
    expect(routing.listActiveSubscriptions).not.toHaveBeenCalled();
  });

  it('requires unexpired handoff and committed outbox state', async () => {
    const { service, handoffs, outbox } = createServices();
    handoffs.findHandoff.mockResolvedValue(null);
    outbox.findByEventId.mockResolvedValue(null);

    await expect(service.execute(createJob())).rejects.toThrow(
      'Harness domain output is missing or expired',
    );
  });

  it('returns a harmless no-subscriber result', async () => {
    const { service, routing, joins, dispatch } = createServices();
    routing.listActiveSubscriptions.mockResolvedValue([]);

    await expect(service.execute(createJob())).resolves.toMatchObject({
      matched: 0,
      dispatched: 0,
    });
    expect(joins.record).not.toHaveBeenCalled();
    expect(dispatch.ensureEligible).not.toHaveBeenCalled();
  });

  it('does not dispatch a consumer whose run policy rejects the late join', async () => {
    const { service, joins, dispatch } = createServices();
    joins.record.mockResolvedValue(false);

    await expect(service.execute(createJob())).resolves.toMatchObject({
      matched: 0,
      dispatched: 0,
    });
    expect(dispatch.ensureEligible).not.toHaveBeenCalled();
  });
});
