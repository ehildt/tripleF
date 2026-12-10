import { Inject, Injectable } from '@nestjs/common';

import type { DatabaseConfig } from '../../database/configs/database-config.adapter.js';
import { DATABASE_CONFIG } from '../../database/constants/database.constants.js';
import { RunRetentionRepository } from '../../harness/services/runs/retention/run-retention.repository.js';
import { ObjectStorageService } from '../../object-storage/services/object-storage.service.js';
import { HARNESS_QUEUE } from '../../queue/constants/queue.constants.js';
import { getHarnessDlqCorrelation } from '../helpers/get-harness-dlq-correlation.helper.js';

import type { DeadLetterCleanupResult } from './dead-letter-cleanup.service.types.js';
import { DeadLetterRetentionRepository } from './dead-letter-retention.repository.js';
import { DlqEventsService } from './dlq-events.service.js';

/** Coordinates DLQ retention, run-scope erasure, and attachment cleanup. */
@Injectable()
export class DeadLetterCleanupService {
  constructor(
    private readonly retentionRepository: DeadLetterRetentionRepository,
    private readonly objectStorage: ObjectStorageService,
    private readonly dlqEventsService: DlqEventsService,
    private readonly runRetention: RunRetentionRepository,
    @Inject(DATABASE_CONFIG)
    private readonly config: DatabaseConfig,
  ) {}

  async cleanup(): Promise<DeadLetterCleanupResult> {
    const { failed, cleared, removed } = this.config;

    const toDelete = await this.retentionRepository.findEligible(
      'Removed',
      removed.retainAmount,
      removed.maxAgeMs,
    );

    const harnessRecords = toDelete
      .filter((record) => record.queueName === HARNESS_QUEUE)
      .map((record) => ({
        id: record.id,
        requestId:
          getHarnessDlqCorrelation({
            payload: record.payload,
            jobId: record.jobId,
          })?.requestId ?? record.jobName,
      }));

    const harnessIds = new Set(harnessRecords.map((record) => record.id));

    const genericDeletion = await this.retentionRepository.hardDeleteMany(
      toDelete
        .filter((record) => !harnessIds.has(record.id))
        .map((record) => record.id),
    );

    const deletedGenericCount = genericDeletion.count;

    const harnessRetention =
      await this.runRetention.deleteRemoved(harnessRecords);

    const deletedCount = deletedGenericCount + harnessRetention.deleted;

    for (const requestId of harnessRetention.releasedRequestIds) {
      try {
        await this.objectStorage.deleteBuffers(requestId);
      } catch {
        // buffer cleanup is best-effort after the request scope is released
      }
    }

    const toRemoved = await this.retentionRepository.findEligible(
      'Cleared',
      cleared.retainAmount,
      cleared.maxAgeMs,
    );

    await this.retentionRepository.moveStatus(
      toRemoved.map((record) => record.id),
      'Removed',
      'Cleared',
    );

    const toCleared = await this.retentionRepository.findEligible(
      'Failed',
      failed.retainAmount,
      failed.maxAgeMs,
    );

    await this.retentionRepository.moveStatus(
      toCleared.map((record) => record.id),
      'Cleared',
      'Failed',
    );

    const deletedIds = [
      ...genericDeletion.deletedIds,
      ...harnessRetention.deletedIds,
    ];

    if (deletedIds.length > 0)
      this.dlqEventsService.broadcastEntriesRemoved(deletedIds);

    this.dlqEventsService.broadcastBulkChanged();

    return {
      deleted: deletedCount,
      stages: { failed, cleared, removed },
    };
  }
}
