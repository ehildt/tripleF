import { randomUUID } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';

import { HarnessQueueJobPayloadSchema } from '../../../harness/jobs/harness-job-payload.schema.js';
import { HARNESS_QUEUE } from '../../../queue/constants/queue.constants.js';

import { ReinstatementRepository } from './reinstatement.repository.js';
import type { ReinstatementRecord } from './reinstatement.repository.types.js';
import { ReinstatementQueueService } from './reinstatement-queue.service.js';

/** Claims one eligible DLQ row and places its deterministic replacement. */
@Injectable()
export class ReinstatementClaimService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly dlqRepository: ReinstatementRepository,
    private readonly queues: ReinstatementQueueService,
  ) {}

  async reinstate(record: ReinstatementRecord): Promise<boolean> {
    if (!this.queues.hasQueue(record.queueName)) {
      this.logger.warn(ReinstatementClaimService.name, {
        msg: 'No queue registered for DLQ record; skipping',
        queueName: record.queueName,
        recordId: record.id,
      });

      return false;
    }

    const replacementJobId = randomUUID();
    let claimed = false;

    try {
      const harnessPayload =
        record.queueName === HARNESS_QUEUE
          ? HarnessQueueJobPayloadSchema.parse(record.payload)
          : null;

      if (harnessPayload && harnessPayload.kind !== 'parent-request') {
        this.logger.warn(ReinstatementClaimService.name, {
          msg: 'Internal harness jobs require parent-owned recovery; skipping independent reinstatement',
          recordId: record.id,
        });

        return false;
      }

      claimed = await this.dlqRepository.claimForReinstatement(
        record,
        replacementJobId,
        harnessPayload
          ? {
              requestId: harnessPayload.requestId,
              rootJobId: replacementJobId,
            }
          : undefined,
      );

      if (!claimed) return false;

      await this.queues.insertReplacement(record, replacementJobId);

      await this.queues.settleAcceptance(
        record,
        replacementJobId,
        replacementJobId,
      );

      return true;
    } catch (error) {
      const existing = await this.queues.insertionExists(
        record,
        replacementJobId,
      );

      if (existing === true) {
        await this.trySettleReplacementAcceptance(record, replacementJobId);
        return true;
      }

      if (existing === false)
        await this.releaseUnqueuedClaim(record, replacementJobId, claimed);

      this.logger.error(ReinstatementClaimService.name, {
        msg: 'Failed to reinstate DLQ record',
        err: error instanceof Error ? error : new Error(String(error)),
        recordId: record.id,
        jobId: replacementJobId,
        insertion: existing === undefined ? 'uncertain' : 'absent',
      });

      return false;
    }
  }

  private async releaseUnqueuedClaim(
    record: ReinstatementRecord,
    replacementJobId: string,
    claimed: boolean,
  ): Promise<void> {
    if (!claimed) return;

    try {
      await this.dlqRepository.releaseReinstatementClaim(
        record,
        replacementJobId,
      );
    } catch (releaseError) {
      this.logger.error(ReinstatementClaimService.name, {
        msg: 'Failed to release a confirmed-uninserted reinstatement claim',
        err:
          releaseError instanceof Error
            ? releaseError
            : new Error(String(releaseError)),
        recordId: record.id,
      });
    }
  }

  private async trySettleReplacementAcceptance(
    record: ReinstatementRecord,
    replacementJobId: string,
  ): Promise<void> {
    try {
      await this.queues.settleAcceptance(
        record,
        replacementJobId,
        replacementJobId,
      );
    } catch (error) {
      this.logger.error(ReinstatementClaimService.name, {
        msg: 'Failed to settle an accepted reinstatement replacement',
        err: error instanceof Error ? error : new Error(String(error)),
        recordId: record.id,
        jobId: replacementJobId,
      });
    }
  }
}
