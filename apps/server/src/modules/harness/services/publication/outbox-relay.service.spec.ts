import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createOutputDispatchJobId } from './helpers/create-output-dispatch-job-id.helper.js';
import { HarnessPublicationRepository } from './harness-publication.repository.js';
import { OutboxRelayService } from './outbox-relay.service.js';
import { HARNESS_OUTBOX_RELAY_BATCH_SIZE } from './publication.constant.js';

function createEnvelope() {
  return {
    eventId: 'event-1',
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
  const queue = { add: vi.fn() };
  const repository = {
    deleteExpired: vi.fn(),
    listUnpublished: vi.fn(),
    markFailed: vi.fn(),
    markPublished: vi.fn(),
  };
  const service = new OutboxRelayService(
    queue as never,
    repository as unknown as HarnessPublicationRepository,
  );

  beforeEach(() => {
    vi.clearAllMocks();
    repository.deleteExpired.mockResolvedValue(0);
    repository.listUnpublished.mockResolvedValue([]);
    repository.markFailed.mockResolvedValue(true);
    repository.markPublished.mockResolvedValue(true);
  });

  it('cleans terminal expired rows and bounds each recovery batch', async () => {
    await expect(service.relayPending()).resolves.toEqual({
      listed: 0,
      published: 0,
      expired: 0,
      alreadyHandled: 0,
    });

    expect(repository.deleteExpired).toHaveBeenCalledWith(expect.any(Date));
    expect(repository.listUnpublished).toHaveBeenCalledWith(
      HARNESS_OUTBOX_RELAY_BATCH_SIZE,
    );
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('publishes a strict reference-only command and records actual acceptance', async () => {
    const envelope = createEnvelope();
    const record = createRecord(envelope);
    const dispatchJobId = createOutputDispatchJobId({
      eventId: envelope.eventId,
    });
    repository.listUnpublished.mockResolvedValue([record]);
    queue.add.mockResolvedValue({ id: dispatchJobId });

    await expect(service.relayPending()).resolves.toEqual({
      listed: 1,
      published: 1,
      expired: 0,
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
    expect(repository.markPublished).toHaveBeenCalledWith({
      eventId: 'event-1',
      dispatchJobId,
      publishedAt: expect.any(Date),
    });
    expect(repository.markFailed).not.toHaveBeenCalled();
  });

  it('expires an event without inserting a queue job', async () => {
    repository.listUnpublished.mockResolvedValue([
      createRecord({
        ...createEnvelope(),
        occurredAt: '1999-12-31T23:00:00.000Z',
        createdAt: '1999-12-31T23:00:00.000Z',
        expiresAt: '2000-01-01T00:00:00.000Z',
      }),
    ]);

    await expect(service.relayPending()).resolves.toMatchObject({ expired: 1 });

    expect(queue.add).not.toHaveBeenCalled();
    expect(repository.markFailed).toHaveBeenCalledWith({
      eventId: 'event-1',
      failedAt: expect.any(Date),
      error: 'Harness domain output expired before publication',
    });
  });

  it('rethrows the original queue failure and leaves publication unresolved', async () => {
    const error = new Error('KeyDB unavailable');
    repository.listUnpublished.mockResolvedValue([createRecord()]);
    queue.add.mockRejectedValue(error);

    await expect(service.relayPending()).rejects.toBe(error);

    expect(repository.markPublished).not.toHaveBeenCalled();
    expect(repository.markFailed).not.toHaveBeenCalled();
  });

  it('does not mark publication when the queue does not return the expected job', async () => {
    repository.listUnpublished.mockResolvedValue([createRecord()]);
    queue.add.mockResolvedValue(undefined);

    await expect(service.relayPending()).rejects.toThrow(
      'Harness output dispatch could not be queued for event event-1',
    );

    expect(repository.markPublished).not.toHaveBeenCalled();
  });

  it('treats a concurrent publication winner as already handled', async () => {
    const envelope = createEnvelope();
    repository.listUnpublished.mockResolvedValue([createRecord(envelope)]);
    queue.add.mockResolvedValue({
      id: createOutputDispatchJobId({ eventId: envelope.eventId }),
    });
    repository.markPublished.mockResolvedValue(false);

    await expect(service.relayPending()).resolves.toMatchObject({
      alreadyHandled: 1,
      published: 0,
    });
  });
});
