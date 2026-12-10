import { Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';
import type { Job } from 'bullmq';

import type {
  HarnessDomainRun,
  Prisma,
} from '../../../../../generated/prisma/client.js';
import { DlqEventsService } from '../../../../dead-letter/services/dlq-events.service.js';
import { ApplicationFailureRegistryService } from '../../../../dead-letter/services/lifecycle/application-failure-registry.service.js';
import { FinalFailureService } from '../../../../dead-letter/services/lifecycle/final-failure.service.js';
import { LifecycleService } from '../../../../dead-letter/services/lifecycle/lifecycle.service.js';
import { HARNESS_QUEUE } from '../../../../queue/constants/queue.constants.js';
import { HarnessQueueJobPayloadSchema } from '../../../jobs/harness-job-payload.schema.js';
import { isHarnessCancellation } from '../../../jobs/helpers/is-harness-cancellation.helper.js';
import type { HarnessContext } from '../../context/harness-context.types.js';
import { HarnessChatStreamingService } from '../../response/harness-chat-streaming.service.js';
import { resolveFinalContentError } from '../../response/helpers/resolve-final-content-error.helper.js';
import { createHarnessRunStart } from '../acquisition/helpers/create-harness-run-start.helper.js';
import { RunAcquisitionRepository } from '../acquisition/run-acquisition.repository.js';

import { createExhaustedRunFailure } from './helpers/create-exhausted-run-failure.helper.js';
import type {
  HarnessChildFailureHandler,
  HarnessFailedJobOptions,
} from './harness-run-lifecycle.service.types.js';
import { RunLifecycleRepository } from './run-lifecycle.repository.js';
import type {
  FailHarnessDomainRunParams,
  FinishHarnessDomainRunParams,
  HarnessDomainRunFinishResult,
} from './run-lifecycle.repository.types.js';

/** Owns guarded run transitions and their coordination with the DLQ lifecycle. */
@Injectable()
export class HarnessRunLifecycleService {
  constructor(
    private readonly runAcquisition: RunAcquisitionRepository,
    private readonly runRepository: RunLifecycleRepository,
    private readonly dlqLifecycle: LifecycleService,
    private readonly applicationFailures: ApplicationFailureRegistryService,
    private readonly finalFailures: FinalFailureService,
    private readonly dlqEvents: DlqEventsService,
    private readonly chatStreaming: HarnessChatStreamingService,
    private readonly logger: CoreLoggerService,
  ) {}

  async start(job: Job<unknown>): Promise<HarnessDomainRun> {
    const params = createHarnessRunStart(job);
    return this.runAcquisition.start(params);
  }

  /** Finalize before streaming; only a newly finalized current attempt may emit. */
  async finish(params: FinishHarnessDomainRunParams): Promise<boolean> {
    const result = await this.runRepository.finish(params);
    if (result === 'finished') return true;
    if (result === 'already-terminal' || result === 'superseded') return false;
    throw new Error(
      `Harness run ${params.requestId} was not finalized (${result})`,
    );
  }

  /** Finalize terminal ownership, then stream only for the winning attempt. */
  async finishAndStream(
    ctx: HarnessContext,
    params: FinishHarnessDomainRunParams,
  ): Promise<void> {
    const failedReason =
      params.status === 'failed'
        ? (ctx.error ??
          resolveFinalContentError(ctx.outputs.finalContent) ??
          'An unexpected error occurred')
        : null;

    const shouldStream = failedReason
      ? await this.finishApplicationFailure(params, failedReason)
      : await this.finish(params);

    if (!shouldStream) return;

    try {
      await this.chatStreaming.streamResult(ctx, params.status);
    } catch (error) {
      try {
        const correction =
          await this.runRepository.correctStreamingFailure(params);

        if (correction === 'unfinalized')
          throw new Error(
            `Harness run ${params.requestId} streaming failure was not persisted`,
            { cause: error },
          );
      } catch (correctionError) {
        this.logger.error(HarnessRunLifecycleService.name, {
          msg: 'Failed to correct run after streaming failure',
          requestId: params.requestId,
          step: 'stream',
          err:
            correctionError instanceof Error
              ? correctionError
              : new Error(String(correctionError)),
        });
      }
      throw error;
    }
  }

  /** Commit application failure and its DLQ row before terminal streaming. */
  private async finishApplicationFailure(
    params: FinishHarnessDomainRunParams,
    failedReason: string,
  ): Promise<boolean> {
    const { result, outcome } = await this.runRepository.fail(
      { ...params, status: 'failed' },
      (transaction, run) =>
        this.finalFailures.recordApplicationInTransaction(
          {
            requestId: params.requestId,
            rootJobId: params.rootJobId,
            attempt: params.attempt,
            parentPayload: (run?.parentPayload ?? {}) as Prisma.InputJsonValue,
            failedReason,
          },
          transaction,
        ),
      false,
    );

    if (outcome) this.dlqEvents.broadcastEntryUpserted(outcome);
    if (outcome && (result === 'finished' || result === 'already-terminal'))
      this.applicationFailures.mark(
        HARNESS_QUEUE,
        params.rootJobId,
        failedReason,
        true,
      );

    if (result === 'finished') return true;
    if (result === 'already-terminal' || result === 'superseded') return false;

    throw new Error(
      `Harness run ${params.requestId} was not finalized (${result})`,
    );
  }

  async onFailed(
    job: Job<unknown>,
    onChildFailed?: HarnessChildFailureHandler,
    options: HarnessFailedJobOptions = { permanent: false },
  ): Promise<void> {
    if (isHarnessCancellation(job.failedReason)) {
      await this.persistFinalState(job, onChildFailed);
      await this.dlqLifecycle.onJobCancelled(job);
      return;
    }

    const parentOwnedChild = this.isParentOwnedChild(job);
    const transactionalFailure =
      !parentOwnedChild && createExhaustedRunFailure(job)?.status === 'failed';

    await this.dlqLifecycle.handleFailed(
      job,
      job.failedReason,
      () => this.persistFinalState(job, onChildFailed, transactionalFailure),
      {
        recordFailure: !parentOwnedChild && !transactionalFailure,
        permanent: options.permanent,
      },
    );
  }

  /** Keep attached internal failures on the single parent-owned response path. */
  private isParentOwnedChild(job: Job<unknown>): boolean {
    if (!job.parent?.id) return false;
    try {
      return (
        HarnessQueueJobPayloadSchema.parse(job.data).kind !== 'parent-request'
      );
    } catch {
      return false;
    }
  }

  /** Persist parent and child outcomes independently before queue removal. */
  private async persistFinalState(
    job: Job<unknown>,
    onChildFailed?: HarnessChildFailureHandler,
    transactionalFailure = false,
  ): Promise<void> {
    let firstFailure: unknown;

    try {
      const transition = createExhaustedRunFailure(job);
      if (transition) {
        const result =
          transactionalFailure && transition.status === 'failed'
            ? await this.persistThrownFailure(job, {
                ...transition,
                status: 'failed',
              })
            : await this.runRepository.finish(transition);
        this.assertFinalized(transition.requestId, result);
      }
    } catch (error) {
      firstFailure = error;
    }

    try {
      await onChildFailed?.();
    } catch (error) {
      if (firstFailure === undefined) firstFailure = error;
      else
        this.logger.error(HarnessRunLifecycleService.name, {
          msg: 'Child failure persistence also failed',
          jobId: job.id,
          err: error instanceof Error ? error : new Error(String(error)),
        });
    }

    if (firstFailure !== undefined) throw firstFailure;
  }

  private async persistThrownFailure(
    job: Job<unknown>,
    transition: FailHarnessDomainRunParams,
  ): Promise<HarnessDomainRunFinishResult> {
    const { result, outcome } = await this.runRepository.fail(
      transition,
      (transaction) =>
        this.finalFailures.recordInTransaction(
          job,
          job.failedReason,
          transaction,
        ),
    );

    if (outcome) this.dlqEvents.broadcastEntryUpserted(outcome);
    return result;
  }

  private assertFinalized(
    requestId: string,
    result: HarnessDomainRunFinishResult,
  ): void {
    if (
      result === 'finished' ||
      result === 'already-terminal' ||
      result === 'superseded' ||
      result === 'not-found' ||
      result === 'unowned'
    )
      return;
    throw new Error(`Harness run ${requestId} was not finalized (${result})`);
  }
}
