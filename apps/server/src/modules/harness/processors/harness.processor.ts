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
import { HarnessQueueJobPayload } from '../jobs/harness-job-payload.schema.js';
import { normalizeHarnessJobPayload } from '../jobs/normalize-harness-job-payload.helper.js';
import { OutputDispatchService } from '../services/execution/dispatch/output-dispatch.service.js';
import { DomainUnitJobExecutionService } from '../services/execution/jobs/domain-unit-job-execution.service.js';
import { ParentRequestExecutionService } from '../services/parent-request/parent-request-execution.service.js';
import { HarnessRunLifecycleService } from '../services/runs/harness-run-lifecycle.service.js';

@Injectable()
@Processor(HARNESS_QUEUE, {
  concurrency: HARNESS_WORKER_CONCURRENCY,
})
export class HarnessProcessor extends WorkerHost {
  constructor(
    private readonly bullMQLogger: BullMQLoggerService,
    private readonly logger: CoreLoggerService,
    private readonly parentRequests: ParentRequestExecutionService,
    private readonly domainUnits: DomainUnitJobExecutionService,
    private readonly outputDispatch: OutputDispatchService,
    private readonly runLifecycle: HarnessRunLifecycleService,
    private readonly dlqLifecycleService: LifecycleService,
  ) {
    super();
  }

  async process(job: Job<HarnessQueueJobPayload>): Promise<unknown> {
    const payload = normalizeHarnessJobPayload(job.data);

    if (payload.kind === 'parent-request')
      return this.parentRequests.execute(job);

    if (payload.kind === 'output-dispatch')
      return this.outputDispatch.execute(job);

    if (payload.kind === 'domain-unit') return this.domainUnits.execute(job);

    throw new Error(`Harness job kind is not active: ${payload.kind}`);
  }

  /* ── Lifecycle Hooks ──────────────────────────────────────────── */

  @OnWorkerEvent('completed')
  protected async onCompleted(job: Job<HarnessQueueJobPayload>) {
    await this.logToBullMQ(job, 'completed');
    await this.dlqLifecycleService.onJobCompleted(job);
  }

  @OnWorkerEvent('active')
  protected async onActive(job: Job<HarnessQueueJobPayload>) {
    await this.logToBullMQ(job, 'active');
  }

  @OnWorkerEvent('failed')
  protected async onFailed(job: Job<HarnessQueueJobPayload>) {
    await this.logFailureToBullMQ(job);
    await this.runLifecycle.onFailed(job, () => this.domainUnits.onFailed(job));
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

  private getFailedReason(
    job: Job<HarnessQueueJobPayload>,
  ): string | undefined {
    return job.failedReason;
  }
}
