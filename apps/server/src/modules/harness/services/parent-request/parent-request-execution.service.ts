import { Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';
import { Job } from 'bullmq';

import { HarnessContextService } from '../context/harness-context.service.js';
import { HarnessStepEngineService } from '../engine/harness-step-engine.service.js';
import { HarnessCancellationService } from '../queue/harness-cancellation.service.js';
import { HarnessRunLifecycleService } from '../runs/harness-run-lifecycle.service.js';
import { createHarnessParentInputHash } from '../runs/helpers/create-harness-parent-input-hash.helper.js';
import { resolveHarnessRunStatus } from '../runs/resolve-harness-run-status.helper.js';

import { ParentCheckpointService } from './parent-checkpoint.service.js';

/** Executes one parent request from durable start through terminal streaming. */
@Injectable()
export class ParentRequestExecutionService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly contextService: HarnessContextService,
    private readonly cancellationService: HarnessCancellationService,
    private readonly stepEngine: HarnessStepEngineService,
    private readonly runLifecycle: HarnessRunLifecycleService,
    private readonly checkpoints: ParentCheckpointService,
  ) {}

  /** Execute a parent job after the processor has validated its payload kind. */
  async execute(job: Job<unknown>): Promise<void> {
    this.logger.info(ParentRequestExecutionService.name, {
      msg: 'building context',
      jobId: job.id,
    });

    const run = await this.runLifecycle.start(job);
    const inputHash = createHarnessParentInputHash(job.data);
    const ctx = await this.contextService.buildContext(job);
    ctx.rootJobId = run.rootJobId;
    ctx.runAttempt = run.attempt;
    ctx.inputHash = inputHash;
    await this.checkpoints.restore(ctx, run, inputHash);

    const controller = this.cancellationService.register(ctx.requestId);
    ctx.abortSignal = controller.signal;

    try {
      this.logger.info(ParentRequestExecutionService.name, {
        msg: 'running step engine',
        requestId: ctx.requestId,
        jobId: job.id,
      });
      await this.stepEngine.run(ctx);
    } finally {
      this.cancellationService.deregister(ctx.requestId, { quiet: true });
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
      requestId: run.requestId,
      rootJobId: run.rootJobId,
      attempt: run.attempt,
      status: runStatus,
    });
  }
}
