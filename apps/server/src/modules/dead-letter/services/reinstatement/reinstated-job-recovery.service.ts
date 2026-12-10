import { Injectable } from '@nestjs/common';
import type { Job } from 'bullmq';

import { isHarnessCancellation } from '../../../harness/jobs/helpers/is-harness-cancellation.helper.js';
import { HarnessQueueService } from '../../../harness/services/queue/harness-queue.service.js';
import { createExhaustedRunFailure } from '../../../harness/services/runs/lifecycle/helpers/create-exhausted-run-failure.helper.js';
import { RunLifecycleRepository } from '../../../harness/services/runs/lifecycle/run-lifecycle.repository.js';
import { HARNESS_QUEUE } from '../../../queue/constants/queue.constants.js';
import { DlqEventsService } from '../dlq-events.service.js';
import { FinalFailureService } from '../lifecycle/final-failure.service.js';
import { LifecycleService } from '../lifecycle/lifecycle.service.js';
import { RetainedJobRemovalService } from '../lifecycle/retained-job-removal.service.js';

import { ReinstatementRepository } from './reinstatement.repository.js';
import type { ReinstatementRecord } from './reinstatement.repository.types.js';
import { ReinstatementQueueService } from './reinstatement-queue.service.js';

/** Reconciles retained or evicted replacements with durable terminal state. */
@Injectable()
export class ReinstatedJobRecoveryService {
  constructor(
    private readonly dlqRepository: ReinstatementRepository,
    private readonly lifecycle: LifecycleService,
    private readonly finalFailures: FinalFailureService,
    private readonly retainedJobs: RetainedJobRemovalService,
    private readonly dlqEvents: DlqEventsService,
    private readonly runs: RunLifecycleRepository,
    private readonly cancellationCleanup: HarnessQueueService,
    private readonly queues: ReinstatementQueueService,
  ) {}

  async recoverCompleted(
    record: ReinstatementRecord,
    job: Job,
    recoveryToken: string,
  ): Promise<void> {
    const failed = await this.isFailedCompletedClaim(record);

    const settled =
      failed && record.status === 'Active'
        ? await this.finalFailures.recordClaimed(
            job,
            record,
            recoveryToken,
            record.failedReason ?? 'Harness application failure recovered',
          )
        : await this.dlqRepository.completeClaimRecovery(
            record,
            recoveryToken,
            {
              status: failed ? 'Failed' : 'Cleared',
              failedReason: failed
                ? (record.failedReason ??
                  'Harness application failure recovered')
                : null,
              nextRetryAt: failed ? new Date() : null,
            },
          );

    if (!settled) return;
    this.dlqEvents.broadcastEntryUpserted(settled);

    await this.retainedJobs.remove(job);

    if (record.queueName === HARNESS_QUEUE)
      await this.cancellationCleanup.recoverRequestCancellation(
        record.requestId ?? record.jobName,
      );
  }

  async recoverFailed(
    record: ReinstatementRecord,
    job: Job,
    recoveryToken: string,
  ): Promise<void> {
    const transition = createExhaustedRunFailure(job);
    if (transition) {
      const result = await this.runs.finish(transition);

      if (
        result !== 'finished' &&
        result !== 'already-terminal' &&
        result !== 'superseded' &&
        result !== 'not-found' &&
        result !== 'unowned'
      )
        throw new Error(`Reinstated harness run was not finalized: ${result}`);
    }

    await this.lifecycle.handleFailed(
      job,
      job.failedReason,
      async () => {
        const settled = isHarnessCancellation(job.failedReason)
          ? await this.dlqRepository.completeClaimRecovery(
              record,
              recoveryToken,
              {
                status: 'Cleared',
                failedAt: null,
                failedReason: null,
                nextRetryAt: null,
              },
            )
          : await this.finalFailures.recordClaimed(
              job,
              record,
              recoveryToken,
              job.failedReason,
            );

        if (!settled)
          throw new Error(
            `Reinstated claim is no longer owned: ${record.jobId}`,
          );

        this.dlqEvents.broadcastEntryUpserted(settled);
      },
      { recordFailure: false, permanent: true },
    );

    if (record.queueName === HARNESS_QUEUE)
      await this.cancellationCleanup.recoverRequestCancellation(
        record.requestId ?? record.jobName,
      );
  }

  async recoverMissing(
    record: ReinstatementRecord,
    recoveryToken: string,
  ): Promise<void> {
    if (record.queueName !== HARNESS_QUEUE) {
      if (this.canRequeueMissingClaim(record)) {
        await this.requeueMissingClaim(record, recoveryToken);
        return;
      }

      throw new Error(`Reinstated job outcome is unknown: ${record.jobId}`);
    }

    const requestId = record.requestId ?? record.jobName;
    const run = await this.runs.findRun(requestId);

    if (!run)
      throw new Error(`Reinstated harness run is missing: ${requestId}`);

    const sameRoot = run.rootJobId === record.rootJobId;

    const terminal =
      run.status === 'completed' ||
      run.status === 'failed' ||
      run.status === 'cancelled';

    if (sameRoot && terminal) {
      await this.dlqRepository.completeClaimRecovery(record, recoveryToken, {
        status: run.status === 'failed' ? 'Failed' : 'Cleared',
        failedReason:
          run.status === 'failed'
            ? (record.failedReason ?? 'Harness application failure recovered')
            : null,
        nextRetryAt: run.status === 'failed' ? new Date() : null,
      });

      await this.cancellationCleanup.recoverRequestCancellation(requestId);
      return;
    }

    const previousRoot =
      record.reinstatePreviousRootJobId ?? record.reinstatePreviousJobId;

    if (
      !sameRoot &&
      (run.status !== 'failed' || run.rootJobId !== previousRoot)
    )
      throw new Error(`Reinstated harness root is unowned: ${requestId}`);

    if (this.canRequeueMissingClaim(record)) {
      await this.requeueMissingClaim(record, recoveryToken);
      return;
    }

    throw new Error(`Reinstated harness run is not terminal: ${requestId}`);
  }

  private async isFailedCompletedClaim(
    record: ReinstatementRecord,
  ): Promise<boolean> {
    if (record.queueName !== HARNESS_QUEUE) return record.status === 'Failed';

    const requestId = record.requestId ?? record.jobName;
    const run = await this.runs.findRun(requestId);

    if (!run)
      throw new Error(`Reinstated harness run is missing: ${requestId}`);

    if (run.rootJobId !== record.rootJobId)
      throw new Error(`Reinstated harness root is unowned: ${requestId}`);

    if (run.status === 'pending' || run.status === 'running')
      throw new Error(`Reinstated harness run is not terminal: ${requestId}`);

    return run.status === 'failed';
  }

  private canRequeueMissingClaim(record: ReinstatementRecord): boolean {
    return record.status === 'Active' && !record.reinstateQueuedAt;
  }

  private async requeueMissingClaim(
    record: ReinstatementRecord,
    recoveryToken: string,
  ): Promise<void> {
    // A fresh failed root is eligible; a claimed terminal root was handled above.
    if (!(await this.dlqRepository.isClaimOwned(record, recoveryToken))) return;
    await this.queues.insertReplacement(record, record.jobId);
    await this.queues.settleAcceptance(record, record.jobId, recoveryToken);
  }
}
