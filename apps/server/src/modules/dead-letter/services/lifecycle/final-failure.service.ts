import { Injectable } from '@nestjs/common';
import type { Job } from 'bullmq';

import {
  type DeadLetterJob,
  Prisma,
} from '../../../../generated/prisma/client.js';
import { QueueConfigService } from '../../../queue/configs/queue-config.service.js';
import { HARNESS_QUEUE } from '../../../queue/constants/queue.constants.js';
import { getHarnessDlqCorrelation } from '../../helpers/get-harness-dlq-correlation.helper.js';
import { DlqEventsService } from '../dlq-events.service.js';

import { DeadLetterFailureRepository } from './dead-letter-failure.repository.js';
import type {
  FinalFailureSource,
  FinalFailureWrite,
  HarnessApplicationFailureParams,
} from './final-failure.service.types.js';

/** Owns durable final-failure construction, correlation, and persistence. */
@Injectable()
export class FinalFailureService {
  constructor(
    private readonly failureRepository: DeadLetterFailureRepository,
    private readonly queueConfigService: QueueConfigService,
    private readonly dlqEventsService: DlqEventsService,
  ) {}

  /** Persist and publish an ordinary nontransactional final failure. */
  async record(job: Job, failedReason?: string): Promise<DeadLetterJob> {
    const entry = await this.writeFinalFailure(
      this.createJobSource(job),
      this.getRetryDelayMs(),
      failedReason,
    );
    this.dlqEventsService.broadcastEntryUpserted(entry);
    return entry;
  }

  /** Persist a thrown parent failure in the run owner's transaction. */
  recordInTransaction(
    job: Job,
    failedReason: string | undefined,
    transaction: Prisma.TransactionClient,
  ): Promise<DeadLetterJob> {
    return this.writeFinalFailure(
      this.createJobSource(job),
      this.getRetryDelayMs(),
      failedReason,
      transaction,
    );
  }

  /** Persist a completed-with-error parent in the same run transaction. */
  recordApplicationInTransaction(
    params: HarnessApplicationFailureParams,
    transaction: Prisma.TransactionClient,
  ): Promise<DeadLetterJob> {
    return this.writeFinalFailure(
      {
        queueName: HARNESS_QUEUE,
        jobId: params.rootJobId,
        jobName: params.requestId,
        attemptsMade: params.attempt,
        payload: params.parentPayload,
      },
      this.getRetryDelayMs(),
      params.failedReason,
      transaction,
      true,
    );
  }

  /** Record a retained job with the caller-resolved reason and owned claim token. */
  recordClaimed(
    job: Job,
    record: DeadLetterJob,
    recoveryToken: string,
    failedReason: string | undefined,
  ): Promise<DeadLetterJob | null> {
    const { data } = this.createFinalFailureWrite(
      this.createJobSource(job),
      this.getRetryDelayMs(),
      failedReason,
    );
    return this.failureRepository.recordClaimedFailure(
      record,
      recoveryToken,
      data,
    );
  }

  private createJobSource(job: Job): FinalFailureSource {
    return {
      queueName: job.queueName,
      jobId: String(job.id),
      jobName: job.name,
      attemptsMade: job.attemptsMade,
      payload: job.data,
    };
  }

  private async writeFinalFailure(
    source: FinalFailureSource,
    retryDelayMs: number,
    failedReason?: string,
    transaction?: Prisma.TransactionClient,
    preserveClaim = false,
  ): Promise<DeadLetterJob> {
    const { input, data } = this.createFinalFailureWrite(
      source,
      retryDelayMs,
      failedReason,
      preserveClaim,
    );
    return transaction
      ? this.failureRepository.upsertByQueueJob(input, data, transaction)
      : this.failureRepository.upsertByQueueJob(input, data);
  }

  private createFinalFailureWrite(
    source: FinalFailureSource,
    retryDelayMs: number,
    failedReason?: string,
    preserveClaim = false,
  ): FinalFailureWrite {
    const correlation =
      source.queueName === HARNESS_QUEUE
        ? getHarnessDlqCorrelation({
            payload: source.payload,
            jobId: source.jobId,
          })
        : null;
    const input = {
      queueName: source.queueName,
      jobId: source.jobId,
      jobName: source.jobName,
    };
    const data: Partial<Prisma.DeadLetterJobCreateInput> = {
      queueName: source.queueName,
      jobId: source.jobId,
      jobName: source.jobName,
      requestId: correlation?.requestId,
      rootJobId: correlation?.rootJobId,
      status: 'Failed',
      failedAt: new Date(),
      failedReason,
      attemptsMade: source.attemptsMade,
      nextRetryAt: new Date(Date.now() + retryDelayMs),
      ...(preserveClaim
        ? {}
        : {
            reinstateClaimedAt: null,
            reinstateClaimToken: null,
            reinstateQueuedAt: null,
            reinstatePreviousStatus: null,
            reinstatePreviousJobId: null,
            reinstatePreviousRootJobId: null,
          }),
      payload: (source.payload ?? {}) as Prisma.InputJsonValue,
    };
    return { input, data };
  }

  private getRetryDelayMs(): number {
    return this.queueConfigService.config.failedJobRetryDelayMs;
  }
}
