import { Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';
import { Job } from 'bullmq';

import { HarnessStepEngineService } from '../engine/harness-step-engine.service.js';
import { PublicationRecoveryService } from '../publication/publication-recovery.service.js';
import { HarnessCancellationService } from '../queue/harness-cancellation.service.js';
import { HarnessRunLifecycleService } from '../runs/lifecycle/harness-run-lifecycle.service.js';
import { resolveHarnessRunStatus } from '../runs/lifecycle/helpers/resolve-harness-run-status.helper.js';

import { DurableParentContextService } from './durable-parent-context.service.js';
import { ParentAssistantResponsePublicationService } from './parent-assistant-response-publication.service.js';
import { ParentSuspensionService } from './parent-suspension.service.js';

/** Executes one parent request from durable start through terminal streaming. */
@Injectable()
export class ParentRequestExecutionService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly parentContext: DurableParentContextService,
    private readonly cancellationService: HarnessCancellationService,
    private readonly stepEngine: HarnessStepEngineService,
    private readonly runLifecycle: HarnessRunLifecycleService,
    private readonly suspension: ParentSuspensionService,
    private readonly publicationRecovery: PublicationRecoveryService,
    private readonly assistantResponses: ParentAssistantResponsePublicationService,
  ) {}

  /** Execute, suspend, or resume a parent after payload validation. */
  async execute(job: Job<unknown>, workerSignal?: AbortSignal): Promise<void> {
    this.logger.info(ParentRequestExecutionService.name, {
      msg: 'building context',
      jobId: job.id,
    });

    const run = await this.runLifecycle.start(job);
    const receipts = await this.suspension.readReceipts(job);

    const ctx = await this.parentContext.restore({
      run,
      fallbackPayload: job.data,
      receipts,
    });

    await this.publicationRecovery.reconcile('commit');
    const controller = this.cancellationService.register(ctx.requestId);
    ctx.abortSignal = workerSignal
      ? AbortSignal.any([controller.signal, workerSignal])
      : controller.signal;

    try {
      this.logger.info(ParentRequestExecutionService.name, {
        msg: 'running step engine',
        requestId: ctx.requestId,
        jobId: job.id,
      });

      if (run.cancelRequestedAt || ctx.abortSignal.aborted) {
        ctx.done = true;
        ctx.doneReason = 'cancelled';
      } else if (!(await this.suspension.applyChildFailure(job, ctx)))
        await this.suspension.run(job, ctx, this.stepEngine);
    } finally {
      this.cancellationService.deregister(ctx.requestId, { quiet: true });
    }

    // A user cancel aborts the controller with an Error reason; the quiet
    // deregister above only fires when the run finished on its own.
    const cancelledByUser =
      ctx.abortSignal.aborted && ctx.abortSignal.reason !== 'deregister-quiet';

    const runStatus = resolveHarnessRunStatus(
      ctx.doneReason,
      cancelledByUser,
      ctx.outputs.finalContent,
    );

    if (runStatus === 'completed' && ctx.doneReason !== 'clarification') {
      try {
        const published = await this.assistantResponses.publish({
          ctx,
          rootJobId: run.rootJobId,
          attempt: run.attempt,
          occurredAt: run.createdAt.toISOString(),
        });
        if (published) await this.publicationRecovery.reconcile('commit');
      } catch (error) {
        // Optional curation must not replace the primary terminal outcome.
        this.logger.warn(ParentRequestExecutionService.name, {
          msg: 'Optional Assistant response publication failed',
          requestId: ctx.requestId,
          step: 'respond',
          err: error instanceof Error ? error : new Error(String(error)),
        });
      }
    }

    await this.runLifecycle.finishAndStream(ctx, {
      requestId: run.requestId,
      rootJobId: run.rootJobId,
      attempt: run.attempt,
      status: runStatus,
    });
  }
}
