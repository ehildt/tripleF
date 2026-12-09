import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { BullMQLoggerService } from '@triplef/bullmq-logger';
import { CoreLoggerService } from '@triplef/core-logger';
import { Job } from 'bullmq';

import { LifecycleService } from '../../dead-letter/services/lifecycle.service.js';
import {
  HARNESS_QUEUE,
  HARNESS_WORKER_CONCURRENCY,
} from '../../queue/constants/queue.constants.js';
import { HarnessJobPayload } from '../dtos/harness-job.dto.js';
import { HarnessContextService } from '../services/context/harness-context.service.js';
import { HarnessStepEngineService } from '../services/engine/harness-step-engine.service.js';
import { HarnessCancellationService } from '../services/queue/harness-cancellation.service.js';
import { HarnessRunLifecycleService } from '../services/runs/harness-run-lifecycle.service.js';
import { resolveHarnessRunStatus } from '../services/runs/resolve-harness-run-status.helper.js';

@Injectable()
@Processor(HARNESS_QUEUE, {
  concurrency: HARNESS_WORKER_CONCURRENCY,
})
export class HarnessProcessor extends WorkerHost {
  constructor(
    private readonly bullMQLogger: BullMQLoggerService,
    private readonly logger: CoreLoggerService,
    private readonly contextService: HarnessContextService,
    private readonly cancellationService: HarnessCancellationService,
    private readonly stepEngine: HarnessStepEngineService,
    private readonly runLifecycle: HarnessRunLifecycleService,
    private readonly dlqLifecycleService: LifecycleService,
  ) {
    super();
  }

  async process(job: Job<HarnessJobPayload>): Promise<void> {
    this.logger.info(HarnessProcessor.name, {
      msg: 'building context',
      jobId: job.id,
    });

    const runAttempt = await this.runLifecycle.start(job);

    const ctx = await this.contextService.buildContext(job);
    ctx.rootJobId = runAttempt.rootJobId;
    ctx.runAttempt = runAttempt.attempt;

    const controller = this.cancellationService.register(ctx.requestId);
    ctx.abortSignal = controller.signal;

    try {
      this.logger.info(HarnessProcessor.name, {
        msg: 'running step engine',
        requestId: ctx.requestId,
        jobId: job.id,
      });
      await this.stepEngine.run(ctx);
    } finally {
      this.cancellationService.deregister(ctx.requestId, {
        quiet: true,
      });
    }

    // A user cancel aborts the controller with an Error reason; the quiet
    // deregister above only fires when the run finished on its own.
    const cancelledByUser =
      controller.signal.aborted &&
      controller.signal.reason !== 'deregister-quiet';

    const runStatus = resolveHarnessRunStatus(
      ctx.doneReason,
      cancelledByUser,
      ctx.outputs.finalContent,
    );

    await this.runLifecycle.finishAndStream(ctx, {
      ...runAttempt,
      status: runStatus,
    });
  }

  /* ── Lifecycle Hooks ──────────────────────────────────────────── */

  @OnWorkerEvent('completed')
  protected async onCompleted(job: Job<HarnessJobPayload>) {
    await this.logToBullMQ(job, 'completed');
    await this.dlqLifecycleService.onJobCompleted(job);
  }

  @OnWorkerEvent('active')
  protected async onActive(job: Job<HarnessJobPayload>) {
    await this.logToBullMQ(job, 'active');
  }

  @OnWorkerEvent('failed')
  protected async onFailed(job: Job<HarnessJobPayload>) {
    await this.logFailureToBullMQ(job);
    await this.runLifecycle.onFailed(job);
  }

  private async logToBullMQ(
    job: Job<HarnessJobPayload>,
    status: 'completed' | 'active',
  ): Promise<void> {
    try {
      await this.bullMQLogger.log(job, status);
    } catch (err) {
      this.logger.error(HarnessProcessor.name, {
        msg: 'BullMQ lifecycle logging failed',
        err: err instanceof Error ? err : new Error(String(err)),
        event: status,
        jobId: job.id,
      });
    }
  }

  private async logFailureToBullMQ(job: Job<HarnessJobPayload>): Promise<void> {
    try {
      const failedReason = this.getFailedReason(job) ?? '';
      if (failedReason.includes('canceled'))
        await this.bullMQLogger.log(job, 'canceled');
      else await this.bullMQLogger.error(job, 'failed');
    } catch (err) {
      this.logger.error(HarnessProcessor.name, {
        msg: 'BullMQ failure logging failed',
        err: err instanceof Error ? err : new Error(String(err)),
        jobId: job.id,
      });
    }
  }

  private getFailedReason(job: Job<HarnessJobPayload>): string | undefined {
    return job.failedReason;
  }
}
