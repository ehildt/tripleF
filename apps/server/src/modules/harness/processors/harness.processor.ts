import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { BullMQLoggerService } from '@triplef/bullmq-logger';
import { CoreLoggerService } from '@triplef/core-logger';
import { Job, UnrecoverableError } from 'bullmq';

import { LifecycleService } from '../../dead-letter/services/lifecycle/lifecycle.service.js';
import {
  HARNESS_QUEUE,
  HARNESS_WORKER_CONCURRENCY,
} from '../../queue/constants/queue.constants.js';
import {
  HarnessQueueJobPayload,
  HarnessQueueJobPayloadSchema,
} from '../jobs/harness-job-payload.schema.js';
import { isHarnessCancellation } from '../jobs/helpers/is-harness-cancellation.helper.js';
import { OutputDispatchService } from '../services/execution/dispatch/output-dispatch.service.js';
import { DomainUnitJobExecutionService } from '../services/execution/jobs/domain-unit-job-execution.service.js';
import { ParentRequestExecutionService } from '../services/parent-request/parent-request-execution.service.js';
import { HarnessCancellationRelayService } from '../services/queue/harness-cancellation-relay.service.js';
import { HarnessQueueService } from '../services/queue/harness-queue.service.js';
import { HarnessRunLifecycleService } from '../services/runs/lifecycle/harness-run-lifecycle.service.js';

@Injectable()
@Processor(HARNESS_QUEUE, {
  concurrency: HARNESS_WORKER_CONCURRENCY,
})
export class HarnessProcessor
  extends WorkerHost
  implements OnApplicationBootstrap
{
  constructor(
    private readonly bullMQLogger: BullMQLoggerService,
    private readonly logger: CoreLoggerService,
    private readonly parentRequests: ParentRequestExecutionService,
    private readonly domainUnits: DomainUnitJobExecutionService,
    private readonly outputDispatch: OutputDispatchService,
    private readonly runLifecycle: HarnessRunLifecycleService,
    private readonly dlqLifecycleService: LifecycleService,
    private readonly cancellationRelay: HarnessCancellationRelayService,
    private readonly queueService: HarnessQueueService,
  ) {
    super();
  }

  async onApplicationBootstrap(): Promise<void> {
    await this.cancellationRelay.subscribe(this.worker);
  }

  async process(
    job: Job<HarnessQueueJobPayload>,
    _token?: string,
    signal?: AbortSignal,
  ): Promise<unknown> {
    const payload = HarnessQueueJobPayloadSchema.parse(job.data);

    try {
      if (signal?.aborted) throw new UnrecoverableError('user-cancelled');

      if (payload.kind === 'parent-request')
        return await this.parentRequests.execute(job, signal);

      if (payload.kind === 'output-dispatch')
        return await this.outputDispatch.execute(job);

      if (payload.kind === 'domain-unit')
        return await this.domainUnits.execute(job, signal);

      throw new Error(`Harness job kind is not active: ${payload.kind}`);
    } catch (error) {
      if (signal?.aborted) throw new UnrecoverableError('user-cancelled');
      throw error;
    }
  }

  /* ── Lifecycle Hooks ──────────────────────────────────────────── */

  @OnWorkerEvent('completed')
  protected async onCompleted(job: Job<HarnessQueueJobPayload>) {
    await this.logToBullMQ(job, 'completed');
    await this.dlqLifecycleService.onJobCompleted(job);
    const payload = HarnessQueueJobPayloadSchema.parse(job.data);
    await this.queueService.recoverRequestCancellation(payload.requestId);
  }

  @OnWorkerEvent('active')
  protected async onActive(job: Job<HarnessQueueJobPayload>) {
    await this.logToBullMQ(job, 'active');
  }

  @OnWorkerEvent('failed')
  protected async onFailed(job: Job<HarnessQueueJobPayload>, error?: Error) {
    await this.logFailureToBullMQ(job);
    const permanent = error instanceof UnrecoverableError;
    await this.runLifecycle.onFailed(
      job,
      () => this.domainUnits.onFailed(job, permanent),
      { permanent },
    );
    const payload = HarnessQueueJobPayloadSchema.parse(job.data);
    await this.queueService.recoverRequestCancellation(payload.requestId);
  }

  private async logToBullMQ(
    job: Job<HarnessQueueJobPayload>,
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

  private async logFailureToBullMQ(
    job: Job<HarnessQueueJobPayload>,
  ): Promise<void> {
    try {
      const failedReason = this.getFailedReason(job) ?? '';
      if (isHarnessCancellation(failedReason))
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

  private getFailedReason(
    job: Job<HarnessQueueJobPayload>,
  ): string | undefined {
    return job.failedReason;
  }
}
