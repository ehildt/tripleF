import { Injectable } from '@nestjs/common';
import type { Job } from 'bullmq';

import type { DeadLetterJob } from '../../../../generated/prisma/client.js';
import { QueueConfigService } from '../../../queue/configs/queue-config.service.js';
import { DeadLetterRepository } from '../dead-letter.repository.js';
import { DlqEventsService } from '../dlq-events.service.js';

import { ApplicationFailureRegistryService } from './application-failure-registry.service.js';
import { DeadLetterFailureRepository } from './dead-letter-failure.repository.js';
import { FinalFailureService } from './final-failure.service.js';
import type { HandleFailedJobOptions } from './lifecycle.service.types.js';
import { RetainedJobRemovalService } from './retained-job-removal.service.js';

/** Coordinates BullMQ completion, cancellation, and terminal failure effects. */
@Injectable()
export class LifecycleService {
  constructor(
    private readonly dlqRepository: DeadLetterRepository,
    private readonly failureRepository: DeadLetterFailureRepository,
    private readonly queueConfigService: QueueConfigService,
    private readonly dlqEventsService: DlqEventsService,
    private readonly applicationFailures: ApplicationFailureRegistryService,
    private readonly finalFailures: FinalFailureService,
    private readonly retainedJobs: RetainedJobRemovalService,
  ) {}

  async onJobCompleted(job: Job): Promise<void> {
    const dlqEntry = await this.dlqRepository.findByQueueJob(
      job.queueName,
      String(job.id),
    );
    const applicationFailure = this.applicationFailures.take(
      job.queueName,
      String(job.id),
    );
    if (applicationFailure !== undefined) {
      if (applicationFailure.recorded) {
        if (dlqEntry?.reinstateClaimedAt) {
          const settled =
            await this.failureRepository.settleRecordedFailure(dlqEntry);
          if (!settled) return;
          this.dlqEventsService.broadcastEntryUpserted(settled);
          await this.retainedJobs.remove(job);
        }
        return;
      }
      await this.finalFailures.record(job, applicationFailure.failedReason);
      if (dlqEntry?.reinstateClaimedAt) await this.retainedJobs.remove(job);
      return;
    }

    if (!dlqEntry) return;
    await this.clearJobFailure(
      job,
      dlqEntry,
      new Date(job.finishedOn ?? Date.now()),
    );
  }

  async onJobCancelled(job: Job): Promise<void> {
    this.applicationFailures.clear(job.queueName, String(job.id));
    await this.clearJobFailure(job);
  }

  /** Finalize durable state before recording and removing terminal work. */
  async handleFailed(
    job: Job,
    failedReason?: string,
    onFinalFailure?: () => Promise<void>,
    options: HandleFailedJobOptions = {},
  ): Promise<boolean> {
    this.applicationFailures.clear(job.queueName, String(job.id));
    if (!options.permanent && !this.hasReachedMaxAttempts(job)) return false;
    // If durable finalization throws, the failed job remains recoverable.
    await onFinalFailure?.();
    if (options.recordFailure !== false)
      await this.finalFailures.record(job, failedReason);
    await this.retainedJobs.remove(job);
    return true;
  }

  private async clearJobFailure(
    job: Job,
    existing?: DeadLetterJob,
    completedAt?: Date,
  ): Promise<void> {
    const dlqEntry =
      existing ??
      (await this.dlqRepository.findByQueueJob(job.queueName, String(job.id)));
    if (!dlqEntry) return;

    const cleared = completedAt
      ? await this.failureRepository.clearCompletedFailure(
          dlqEntry,
          completedAt,
        )
      : await this.dlqRepository.update(dlqEntry.id, {
          status: 'Cleared',
          failedReason: null,
          reinstateClaimedAt: null,
          reinstateClaimToken: null,
          reinstateQueuedAt: null,
          reinstatePreviousStatus: null,
          reinstatePreviousJobId: null,
          reinstatePreviousRootJobId: null,
        });
    if (!cleared) return;
    this.dlqEventsService.broadcastEntryUpserted(cleared);
    if (dlqEntry.reinstateClaimedAt) await this.retainedJobs.remove(job);
  }

  private hasReachedMaxAttempts(job: Job): boolean {
    const maxAttempts =
      this.queueConfigService.config.defaultJobOptions.attempts ?? 3;
    return job.attemptsMade >= maxAttempts;
  }
}
