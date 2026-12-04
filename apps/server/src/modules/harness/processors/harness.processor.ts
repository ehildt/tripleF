import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable, OnModuleInit } from '@nestjs/common';
import { BullMQLoggerService } from '@triplef/bullmq-logger';
import { CoreLoggerService } from '@triplef/core-logger';
import { Job } from 'bullmq';

import { LifecycleService } from '../../dead-letter/services/lifecycle.service.js';
import {
  HARNESS_QUEUE,
  HARNESS_WORKER_CONCURRENCY,
} from '../../queue/constants/queue.constants.js';
import { HarnessJobPayload } from '../dtos/harness-job.dto.js';
import { HarnessCancellationService } from '../services/harness-cancellation.service.js';
import { HarnessChatStreamingService } from '../services/harness-chat-streaming.service.js';
import { HarnessContextService } from '../services/harness-context.service.js';
import { HarnessStepEngineService } from '../services/harness-step-engine.service.js';
import { StepRegistryService } from '../services/step-registry.service.js';
import { ExecuteStepService } from '../services/steps/execute-step.service.js';
import { InterpretStepService } from '../services/steps/interpret-step.service.js';
import { MemoryProfileStepService } from '../services/steps/memory-profile-step.service.js';
import { RespondStepService } from '../services/steps/respond-step.service.js';
import { SanitizeStepService } from '../services/steps/sanitize-step.service.js';
import { VectorizeStepService } from '../services/steps/vectorize-step.service.js';

@Injectable()
@Processor(HARNESS_QUEUE, {
  concurrency: HARNESS_WORKER_CONCURRENCY,
})
export class HarnessProcessor extends WorkerHost implements OnModuleInit {
  constructor(
    private readonly bullMQLogger: BullMQLoggerService,
    private readonly logger: CoreLoggerService,
    private readonly contextService: HarnessContextService,
    private readonly cancellationService: HarnessCancellationService,
    private readonly stepEngine: HarnessStepEngineService,
    private readonly chatStreaming: HarnessChatStreamingService,
    private readonly interpretStepService: InterpretStepService,
    private readonly executeStepService: ExecuteStepService,
    private readonly respondStepService: RespondStepService,
    private readonly sanitizeStepService: SanitizeStepService,
    private readonly memoryProfileStepService: MemoryProfileStepService,
    private readonly vectorizeStepService: VectorizeStepService,
    private readonly stepRegistryService: StepRegistryService,
    private readonly dlqLifecycleService: LifecycleService,
  ) {
    super();
  }

  onModuleInit(): void {
    this.stepRegistryService
      .addStep('interpret', {
        execute: (ctx) => this.interpretStepService.execute(ctx),
      })
      .addStep(
        'execute',
        { execute: (ctx) => this.executeStepService.execute(ctx) },
        ['interpret'],
      )
      .addStep(
        'sanitize',
        { execute: (ctx) => this.sanitizeStepService.execute(ctx) },
        ['execute'],
      )
      .addStep(
        'respond',
        { execute: (ctx) => this.respondStepService.execute(ctx) },
        ['sanitize'],
      )
      // Cognition runs on EVERY answered turn (never classifier-gated):
      // derived understanding of the user accrues from ordinary turns
      // ("subconscious formation") — one dedicated call with the turn's two
      // sides and the current document. Never fails the turn.
      .addStep(
        'memoryProfile',
        { execute: (ctx) => this.memoryProfileStepService.execute(ctx) },
        ['respond'],
      )
      // The judged memory write: one judged job per turn-side enqueued after
      // the response succeeded (the engine stops on any step failure). The
      // worker's extraction step decides with a schema-enforced verdict what
      // (if anything) the turn is worth — no classifier gate, no blind
      // always-store path. See VectorizeStepService.
      .addStep(
        'vectorize',
        { execute: (ctx) => this.vectorizeStepService.execute(ctx) },
        ['respond'],
      );
  }

  async process(job: Job<HarnessJobPayload>): Promise<void> {
    const ctx = await this.contextService.buildContext(job);
    const controller = this.cancellationService.register(ctx.requestId);
    ctx.abortSignal = controller.signal;

    try {
      await this.stepEngine.run(ctx);
    } finally {
      this.cancellationService.deregister(ctx.requestId, {
        quiet: true,
      });
    }

    // A user cancel aborts the controller with an Error reason; the quiet
    // deregister above only fires when the run finished on its own.
    const cancelledByUser = controller.signal.reason !== 'deregister-quiet';

    // Application-level step failures complete the job (the step engine
    // catches step errors), so they reach the DLQ from the completed hook
    // instead of the failed one. User-cancelled runs are not DLQ material.
    if (ctx.doneReason === 'error' && !cancelledByUser) {
      this.dlqLifecycleService.markApplicationFailure(
        ctx.requestId,
        ctx.error ?? 'An unexpected error occurred',
      );
    }

    await this.chatStreaming.streamResult(ctx);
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
    await this.dlqLifecycleService.onJobFailed();
    await this.dlqLifecycleService.handleFailed(job, this.getFailedReason(job));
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
