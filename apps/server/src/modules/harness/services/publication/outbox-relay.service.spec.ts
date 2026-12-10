import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { DomainRoutingRepository } from '../runs/routing/domain-routing.repository.js';

import { createOutputDispatchJobId } from './helpers/create-output-dispatch-job-id.helper.js';
import { HandoffRepository } from './handoff.repository.js';
import { OutboxRepository } from './outbox.repository.js';
import { OutboxRelayService } from './outbox-relay.service.js';
import { HARNESS_OUTBOX_RELAY_BATCH_SIZE } from './publication.constant.js';

function createEnvelope(eventId = 'event-1') {
  return {
    eventId,
    requestId: 'req-1',
    unitId: 'unit-1',
    domain: 'research',
    outputType: 'research.result',
    schemaVersion: 1,
    outputRef: 'req-1/unit-1/research.result',
    occurredAt: '2026-12-09T09:00:00.000Z',
    createdAt: '2026-12-09T10:00:00.000Z',
    expiresAt: '2099-12-10T10:00:00.000Z',
  };
}

function createRecord(envelope = createEnvelope()) {
  return {
    eventId: envelope.eventId,
    requestId: envelope.requestId,
    rootJobId: 'root-1',
    handoffRef: envelope.outputRef,
    envelope,
    createdAt: new Date(envelope.createdAt),
  };
}

describe('OutboxRelayService', () => {
  const queue = { add: vi.fn(), qualifiedName: 'bull:harness' };
  const handoffs = { deleteExpired: vi.fn() };
  const routing = { listDependenciesByProducer: vi.fn() };
  const outbox = {
    listUnpublished: vi.fn(),
    markFailed: vi.fn(),
    markPublished: vi.fn(),
  };
  const service = new OutboxRelayService(
    queue as never,
    handoffs as unknown as HandoffRepository,
    outbox as unknown as OutboxRepository,
    routing as unknown as DomainRoutingRepository,
  );

  beforeEach(() => {
    vi.clearAllMocks();
    handoffs.deleteExpired.mockResolvedValue(0);
    routing.listDependenciesByProducer.mockResolvedValue([]);
    outbox.listUnpublished.mockResolvedValue([]);
    outbox.markFailed.mockResolvedValue(true);
    outbox.markPublished.mockResolvedValue(true);
  });

  it('cleans terminal expired rows and bounds each recovery read', async () => {
    await expect(service.relayPending()).resolves.toEqual({
      listed: 0,
      published: 0,
      expired: 0,
      invalid: 0,
      alreadyHandled: 0,
    });

    expect(handoffs.deleteExpired).toHaveBeenCalledWith(expect.any(Date));
    expect(outbox.listUnpublished).toHaveBeenCalledWith(
      HARNESS_OUTBOX_RELAY_BATCH_SIZE,
    );
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('publishes a strict reference-only command and records actual acceptance', async () => {
    const envelope = createEnvelope();
    const record = createRecord(envelope);
    const dispatchJobId = createOutputDispatchJobId({
      eventId: envelope.eventId,
      rootJobId: record.rootJobId,
    });
    outbox.listUnpublished.mockResolvedValue([record]);
    queue.add.mockResolvedValue({ id: dispatchJobId });

    await expect(service.relayPending()).resolves.toEqual({
      listed: 1,
      published: 1,
      expired: 0,
      invalid: 0,
      alreadyHandled: 0,
    });

    expect(queue.add).toHaveBeenCalledWith(
      'output-dispatch',
      {
        kind: 'output-dispatch',
        requestId: 'req-1',
        rootJobId: 'root-1',
        eventId: 'event-1',
        producerUnitId: 'unit-1',
        outputType: 'research.result',
        schemaVersion: 1,
        outputRef: 'req-1/unit-1/research.result',
      },
      { jobId: dispatchJobId },
    );
    expect(outbox.markPublished).toHaveBeenCalledWith({
      eventId: 'event-1',
      rootJobId: 'root-1',
      dispatchJobId,
      publishedAt: expect.any(Date),
    });
    expect(outbox.markFailed).not.toHaveBeenCalled();
  });

  it('attaches required downstream dispatch while keeping the parent failure policy', async () => {
    const envelope = createEnvelope();
    const record = createRecord(envelope);
    const dispatchJobId = createOutputDispatchJobId({
      eventId: envelope.eventId,
      rootJobId: record.rootJobId,
    });
    outbox.listUnpublished.mockResolvedValue([record]);
    routing.listDependenciesByProducer.mockResolvedValue([{ required: true }]);
    queue.add.mockResolvedValue({ id: dispatchJobId });

    await service.relayPending();

    expect(queue.add).toHaveBeenCalledWith(
      'output-dispatch',
      expect.any(Object),
      {
        jobId: dispatchJobId,
        parent: { id: 'root-1', queue: 'bull:harness' },
        continueParentOnFailure: true,
      },
    );
  });

  it('drains a full batch and its remainder without another recovery signal', async () => {
    const records = Array.from({ length: 101 }, (_, index) =>
      createRecord(createEnvelope(`event-${index}`)),
    );
    outbox.listUnpublished
      .mockResolvedValueOnce(records.slice(0, 100))
      .mockResolvedValueOnce(records.slice(100));
    queue.add.mockImplementation(async (_name, payload) => ({
      id: createOutputDispatchJobId({
        eventId: payload.eventId,
        rootJobId: payload.rootJobId,
      }),
    }));

    await expect(service.relayPending()).resolves.toEqual({
      listed: 101,
      published: 101,
      expired: 0,
      invalid: 0,
      alreadyHandled: 0,
    });
    expect(outbox.listUnpublished).toHaveBeenCalledTimes(2);
  });

  it('fails a malformed record and continues with later valid output', async () => {
    const malformed = {
      ...createRecord(),
      eventId: 'invalid-event',
      envelope: { invalid: true },
    };
    const valid = createRecord(createEnvelope('valid-event'));
    outbox.listUnpublished.mockResolvedValue([malformed, valid]);
    queue.add.mockResolvedValue({
      id: createOutputDispatchJobId({
        eventId: valid.eventId,
        rootJobId: valid.rootJobId,
      }),
    });

    await expect(service.relayPending()).resolves.toEqual({
      listed: 2,
      published: 1,
      expired: 0,
      invalid: 1,
      alreadyHandled: 0,
    });
    expect(outbox.markFailed).toHaveBeenCalledWith({
      eventId: 'invalid-event',
      rootJobId: 'root-1',
      failedAt: expect.any(Date),
      error: 'Harness domain output envelope is invalid',
    });
    expect(queue.add).toHaveBeenCalledOnce();
  });

  it('expires an event without inserting a queue job', async () => {
    outbox.listUnpublished.mockResolvedValue([
      createRecord({
        ...createEnvelope(),
        occurredAt: '1999-12-31T23:00:00.000Z',
        createdAt: '1999-12-31T23:00:00.000Z',
        expiresAt: '2000-01-01T00:00:00.000Z',
      }),
    ]);

    await expect(service.relayPending()).resolves.toMatchObject({ expired: 1 });

    expect(queue.add).not.toHaveBeenCalled();
    expect(outbox.markFailed).toHaveBeenCalledWith({
      eventId: 'event-1',
      rootJobId: 'root-1',
      failedAt: expect.any(Date),
      error: 'Harness domain output expired before publication',
    });
  });

  it('re-reads a freshly rebound generation after a stale publication outcome', async () => {
    const oldRecord = createRecord();
    const newRecord = { ...oldRecord, rootJobId: 'root-2' };
    outbox.listUnpublished
      .mockResolvedValueOnce([oldRecord])
      .mockResolvedValueOnce([newRecord]);
    outbox.markPublished
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);
    queue.add.mockImplementation(async (_name, payload) => ({
      id: createOutputDispatchJobId({
        eventId: payload.eventId,
        rootJobId: payload.rootJobId,
      }),
    }));

    await expect(service.relayPending()).resolves.toMatchObject({
      listed: 2,
      published: 1,
      alreadyHandled: 1,
    });
    expect(outbox.markPublished).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ rootJobId: 'root-1' }),
    );
    expect(outbox.markPublished).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ rootJobId: 'root-2' }),
    );
    const firstJobId = queue.add.mock.calls[0][2].jobId;
    const secondJobId = queue.add.mock.calls[1][2].jobId;
    expect(firstJobId).not.toBe(secondJobId);
  });

  it('rethrows the original queue failure and leaves publication unresolved', async () => {
    const error = new Error('KeyDB unavailable');
    outbox.listUnpublished.mockResolvedValue([createRecord()]);
    queue.add.mockRejectedValue(error);

    await expect(service.relayPending()).rejects.toBe(error);

    expect(outbox.markPublished).not.toHaveBeenCalled();
    expect(outbox.markFailed).not.toHaveBeenCalled();
  });

  it('does not mark publication when the queue does not return the expected job', async () => {
    outbox.listUnpublished.mockResolvedValue([createRecord()]);
    queue.add.mockResolvedValue(undefined);

    await expect(service.relayPending()).rejects.toThrow(
      'Harness output dispatch could not be queued for event event-1',
    );

    expect(outbox.markPublished).not.toHaveBeenCalled();
  });

  it('treats a concurrent publication winner as already handled', async () => {
    const envelope = createEnvelope();
    outbox.listUnpublished.mockResolvedValue([createRecord(envelope)]);
    queue.add.mockResolvedValue({
      id: createOutputDispatchJobId({
        eventId: envelope.eventId,
        rootJobId: 'root-1',
      }),
    });
    outbox.markPublished.mockResolvedValue(false);

    await expect(service.relayPending()).resolves.toMatchObject({
      alreadyHandled: 1,
      published: 0,
    });
  });
});
