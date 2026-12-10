import { describe, expect, it, vi } from 'vitest';

import type { DatabaseConfig } from '../../database/configs/database-config.adapter.js';
import type { RunRetentionRepository } from '../../harness/services/runs/retention/run-retention.repository.js';
import type { ObjectStorageService } from '../../object-storage/services/object-storage.service.js';

import { DeadLetterCleanupService } from './dead-letter-cleanup.service.js';
import type { DeadLetterRetentionRepository } from './dead-letter-retention.repository.js';
import type { DlqEventsService } from './dlq-events.service.js';

function createService() {
  const repository = {
    findEligible: vi.fn().mockResolvedValue([]),
    hardDeleteMany: vi.fn().mockResolvedValue({ count: 0, deletedIds: [] }),
    moveStatus: vi.fn().mockResolvedValue({ moved: 0 }),
  };
  const config = {
    failed: { retainAmount: 1, maxAgeMs: 1 },
    cleared: { retainAmount: 1, maxAgeMs: 1 },
    removed: { retainAmount: 1, maxAgeMs: 1 },
  };
  const objectStorage = { deleteBuffers: vi.fn().mockResolvedValue(undefined) };
  const events = {
    broadcastEntriesRemoved: vi.fn(),
    broadcastBulkChanged: vi.fn(),
  };
  const runRetention = {
    deleteRemoved: vi.fn().mockResolvedValue({
      deleted: 0,
      deletedIds: [],
      releasedRequestIds: [],
    }),
  };
  const service = new DeadLetterCleanupService(
    repository as unknown as DeadLetterRetentionRepository,
    objectStorage as unknown as ObjectStorageService,
    events as unknown as DlqEventsService,
    runRetention as unknown as RunRetentionRepository,
    config as DatabaseConfig,
  );
  return { service, repository, objectStorage, events, runRetention };
}

describe('DeadLetterCleanupService', () => {
  it('applies conditional stage transitions and broadcasts one bulk change', async () => {
    const { service, repository, events } = createService();

    await expect(service.cleanup()).resolves.toMatchObject({ deleted: 0 });
    expect(repository.moveStatus).toHaveBeenNthCalledWith(
      1,
      [],
      'Removed',
      'Cleared',
    );
    expect(repository.moveStatus).toHaveBeenNthCalledWith(
      2,
      [],
      'Cleared',
      'Failed',
    );
    expect(events.broadcastEntriesRemoved).not.toHaveBeenCalled();
    expect(events.broadcastBulkChanged).toHaveBeenCalledOnce();
  });

  it('coordinates generic erasure and protected harness scope without deleting buffers', async () => {
    const { service, repository, objectStorage, events, runRetention } =
      createService();
    repository.findEligible.mockImplementation(async (status: string) =>
      status === 'Removed'
        ? [
            { id: 'generic-1', queueName: 'vectorize' },
            {
              id: 'child-1',
              queueName: 'harness',
              jobId: 'child-job-1',
              jobName: 'domain-unit',
              payload: {
                kind: 'domain-unit',
                requestId: 'req-1',
                rootJobId: 'root-1',
                unitId: 'research-1',
                attempt: 1,
              },
            },
          ]
        : [],
    );
    repository.hardDeleteMany.mockResolvedValue({
      count: 1,
      deletedIds: ['generic-1'],
    });
    runRetention.deleteRemoved.mockResolvedValue({
      deleted: 1,
      deletedIds: ['child-1'],
      releasedRequestIds: [],
    });

    await expect(service.cleanup()).resolves.toMatchObject({ deleted: 2 });
    expect(repository.hardDeleteMany).toHaveBeenCalledWith(['generic-1']);
    expect(runRetention.deleteRemoved).toHaveBeenCalledWith([
      { id: 'child-1', requestId: 'req-1' },
    ]);
    expect(objectStorage.deleteBuffers).not.toHaveBeenCalled();
    expect(events.broadcastEntriesRemoved).toHaveBeenCalledWith([
      'generic-1',
      'child-1',
    ]);
  });

  it('releases buffers only for request scopes released by retention', async () => {
    const { service, repository, objectStorage, runRetention } =
      createService();
    repository.findEligible.mockImplementation(async (status: string) =>
      status === 'Removed'
        ? [
            {
              id: 'parent-1',
              queueName: 'harness',
              jobId: 'root-1',
              jobName: 'req-1',
              payload: {
                kind: 'parent-request',
                requestId: 'req-1',
                meta: [],
                filters: {},
              },
            },
          ]
        : [],
    );
    runRetention.deleteRemoved.mockResolvedValue({
      deleted: 1,
      deletedIds: ['parent-1'],
      releasedRequestIds: ['req-1'],
    });

    await service.cleanup();

    expect(objectStorage.deleteBuffers).toHaveBeenCalledWith('req-1');
  });

  it('does not broadcast selected rows whose deletion lost its status fence', async () => {
    const { service, repository, events } = createService();
    repository.findEligible.mockImplementation(async (status: string) =>
      status === 'Removed' ? [{ id: 'generic-1', queueName: 'vectorize' }] : [],
    );
    repository.hardDeleteMany.mockResolvedValue({
      count: 0,
      deletedIds: [],
    });

    await expect(service.cleanup()).resolves.toMatchObject({ deleted: 0 });
    expect(events.broadcastEntriesRemoved).not.toHaveBeenCalled();
  });
});
