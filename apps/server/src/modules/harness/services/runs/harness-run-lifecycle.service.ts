import { Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';
import type { Job } from 'bullmq';

import type { HarnessDomainRun } from '../../../../generated/prisma/client.js';
import { LifecycleService } from '../../../dead-letter/services/lifecycle.service.js';
import type { HarnessContext } from '../context/harness-context.types.js';
import { HarnessChatStreamingService } from '../response/harness-chat-streaming.service.js';
import { resolveFinalContentError } from '../response/helpers/resolve-final-content-error.helper.js';

import { createExhaustedRunFailure } from './create-exhausted-run-failure.helper.js';
import { createHarnessRunStart } from './create-harness-run-start.helper.js';
import type { HarnessChildFailureHandler } from './harness-run-lifecycle.service.types.js';
import { RunLifecycleRepository } from './run-lifecycle.repository.js';
import type { FinishHarnessDomainRunParams } from './run-lifecycle.repository.types.js';

/** Owns guarded run transitions and their coordination with the DLQ lifecycle. */
@Injectable()
export class HarnessRunLifecycleService {
  constructor(
    private readonly runRepository: RunLifecycleRepository,
    private readonly dlqLifecycle: LifecycleService,
    private readonly chatStreaming: HarnessChatStreamingService,
    private readonly logger: CoreLoggerService,
  ) {}

  async start(job: Job<unknown>): Promise<HarnessDomainRun> {
    const params = createHarnessRunStart(job);
    return this.runRepository.start(params);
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
    const shouldStream = await this.finish(params);
    if (!shouldStream) return;

    if (params.status === 'failed')
      this.dlqLifecycle.markApplicationFailure(
        params.requestId,
        ctx.error ??
          resolveFinalContentError(ctx.outputs.finalContent) ??
          'An unexpected error occurred',
      );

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

  async onFailed(
    job: Job<unknown>,
    onChildFailed?: HarnessChildFailureHandler,
  ): Promise<void> {
    await this.dlqLifecycle.onJobFailed();
    await this.dlqLifecycle.handleFailed(job, job.failedReason, async () => {
      let firstFailure: unknown;

      try {
        const transition = createExhaustedRunFailure(job);
        if (transition) {
          const result = await this.runRepository.finish(transition);
          if (
            result !== 'finished' &&
            result !== 'already-terminal' &&
            result !== 'superseded' &&
            result !== 'not-found' &&
            result !== 'unowned'
          )
            throw new Error(
              `Harness run ${transition.requestId} was not finalized (${result})`,
            );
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
    });
  }
}
