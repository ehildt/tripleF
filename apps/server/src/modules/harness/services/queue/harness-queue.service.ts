import { MultipartFile } from '@fastify/multipart';
import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';
import { Job, Queue } from 'bullmq';

import { ObjectStorageService } from '../../../object-storage/services/object-storage.service.js';
import { HARNESS_QUEUE } from '../../../queue/constants/queue.constants.js';
import { FastifyMultipartDataWithFiltersReq } from '../../dtos/harness-job.dto.js';
import { HarnessQueueJobPayloadSchema } from '../../jobs/harness-job-payload.schema.js';
import { HarnessParentRequestJobPayloadSchema } from '../../jobs/payloads/parent-request-job-payload.schema.js';
import { mapFilePayload } from '../helpers/map-file-payload.helper.js';
import type { MultipartFilePayload } from '../helpers/map-file-payload.helper.types.js';
import { RunCancellationRepository } from '../runs/cancellation/run-cancellation.repository.js';
import { HARNESS_CANCELLATION_RECOVERY_BATCH_SIZE } from '../runs/harness-run.constant.js';
import { RunLifecycleRepository } from '../runs/lifecycle/run-lifecycle.repository.js';

import { HarnessCancellationService } from './harness-cancellation.service.js';
import { HarnessCancellationRelayService } from './harness-cancellation-relay.service.js';

@Injectable()
export class HarnessQueueService {
  constructor(
    private readonly logger: CoreLoggerService,
    @InjectQueue(HARNESS_QUEUE)
    private readonly queue: Queue,
    private readonly objectStorage: ObjectStorageService,
    private readonly cancellationService: HarnessCancellationService,
    private readonly cancellationRelay: HarnessCancellationRelayService,
    private readonly runCancellation: RunCancellationRepository,
    private readonly runs: RunLifecycleRepository,
  ) {}

  async toFilePayloads(
    images: Array<MultipartFile>,
    providedHashes?: string[],
    fingerprint: boolean = true,
  ): Promise<MultipartFilePayload[]> {
    return await Promise.all(
      images.map((file, index) =>
        mapFilePayload(file, index, providedHashes, fingerprint),
      ),
    );
  }

  async emit(
    req: FastifyMultipartDataWithFiltersReq,
  ): Promise<Job | undefined> {
    const requestId = req.filters.requestId!;

    const payload = HarnessParentRequestJobPayloadSchema.parse({
      kind: 'parent-request',
      requestId,
      meta: req.meta.filter(Boolean),
      filters: req.filters,
    });

    try {
      await this.objectStorage.uploadBuffers(
        req.filters.sessionId,
        req.filters.conversationId,
        requestId,
        req.buffers.filter(Boolean),
        req.meta.filter(Boolean),
      );
    } catch (err) {
      this.logger.error(HarnessQueueService.name, {
        msg: 'Failed to upload buffers to object storage',
        requestId,
        step: 'queue',
        err: err instanceof Error ? err : new Error(String(err)),
      });
      return undefined;
    }

    let job: Job | undefined;

    try {
      job = await this.queue.add(requestId, payload);
    } catch (err) {
      this.logger.error(HarnessQueueService.name, {
        msg: 'Failed to add job to queue',
        requestId,
        step: 'queue',
        err: err instanceof Error ? err : new Error(String(err)),
      });
      try {
        await this.objectStorage.deleteBuffers(requestId);
      } catch (cleanupErr) {
        this.logger.error(HarnessQueueService.name, {
          msg: 'Failed to clean up object-storage buffers',
          requestId,
          step: 'queue',
          err:
            cleanupErr instanceof Error
              ? cleanupErr
              : new Error(String(cleanupErr)),
        });
      }
      return undefined;
    }

    return job;
  }

  async cancel(requestId: string): Promise<boolean> {
    const reason = 'user-cancelled';

    try {
      const requested = await this.runCancellation.request(requestId, reason);
      const run = await this.runs.findRun(requestId);

      if (run?.status === 'failed' && !requested)
        return this.finalizeInactiveFailedCancellation(
          requestId,
          run.cancelRequestedAt,
        );

      const aborted = this.cancellationService.cancel(requestId, reason);

      const requeueParent =
        run?.status === 'running' && run.cancelRequestedAt !== null;

      const jobs = await this.queue.getJobs(
        [
          'waiting',
          'delayed',
          'prioritized',
          'waiting-children',
          'active',
          'failed',
        ],
        0,
        -1,
      );

      const correlated = jobs.filter((job) =>
        this.isRequestJob(job, requestId, run?.rootJobId),
      );

      const technicalIds = new Set(
        correlated.flatMap((job) => (job.id ? [job.id] : [])),
      );

      if (run?.rootJobId) technicalIds.add(run.rootJobId);

      for (const jobId of technicalIds)
        await this.cancellationRelay.cancel({ jobId, reason });

      const removedParent = await this.removeUnprocessedJobs(
        correlated,
        requestId,
        run?.rootJobId,
        requeueParent,
      );

      if (
        requeueParent &&
        run &&
        !correlated.some((job) => job.id === run.rootJobId)
      )
        await this.requeueCancelledParent(
          requestId,
          run.rootJobId,
          run.parentPayload,
        );

      const terminalCancellation =
        requested && (run?.status === 'failed' || run?.status === 'completed');

      const settleReplacement =
        run?.status === 'failed' &&
        (removedParent || !correlated.some((job) => job.name === requestId));

      let terminalFinalized = false;

      if (terminalCancellation)
        terminalFinalized = await this.runCancellation.finalizeTerminal(
          requestId,
          settleReplacement,
        );

      if (
        terminalFinalized ||
        run?.status === 'cancelled' ||
        (!run && removedParent)
      )
        await this.objectStorage.deleteBuffers(requestId);

      return requested || aborted || technicalIds.size > 0;
    } catch (err) {
      this.logger.error(HarnessQueueService.name, {
        msg: 'Failed to cancel job',
        requestId,
        step: 'queue',
        err: err instanceof Error ? err : new Error(String(err)),
      });
      throw err;
    }
  }

  /** Reconcile a stale failed marker after its Active replacement disappeared. */
  private async finalizeInactiveFailedCancellation(
    requestId: string,
    cancelRequestedAt: Date | null,
  ): Promise<false> {
    if (cancelRequestedAt) {
      await this.runCancellation.finalizeTerminal(requestId);
      await this.objectStorage.deleteBuffers(requestId);
    }
    return false;
  }

  /** Reconcile durable cancellations after startup or a backend reconnect. */
  async recoverCancellation(): Promise<void> {
    let cursor: string | undefined;
    do {
      const requested = await this.runCancellation.findRequested(cursor);
      for (const run of requested) {
        try {
          await this.cancel(run.requestId);
        } catch (error) {
          this.logger.error(HarnessQueueService.name, {
            msg: 'Failed to recover one cancelled request',
            requestId: run.requestId,
            step: 'cancellation',
            err: error instanceof Error ? error : new Error(String(error)),
          });
        }
      }

      cursor =
        requested.length === HARNESS_CANCELLATION_RECOVERY_BATCH_SIZE
          ? requested.at(-1)?.requestId
          : undefined;
    } while (cursor);
  }

  /** Reconcile a marker or release buffers after terminal parent cancellation. */
  async recoverRequestCancellation(requestId: string): Promise<void> {
    const run = await this.runs.findRun(requestId);
    if (run?.status === 'cancelled') {
      await this.objectStorage.deleteBuffers(requestId);
      return;
    }
    if (run?.cancelRequestedAt) await this.cancel(requestId);
  }

  private isRequestJob(
    job: Job,
    requestId: string,
    rootJobId?: string,
  ): boolean {
    if (job.name === requestId || job.id === rootJobId) return true;
    try {
      return (
        HarnessQueueJobPayloadSchema.parse(job.data).requestId === requestId
      );
    } catch {
      return false;
    }
  }

  /** Atomically remove an inactive parent tree; detach only independent work. */
  private async removeUnprocessedJobs(
    jobs: Job[],
    requestId: string,
    rootJobId?: string,
    requeueParent = false,
  ): Promise<boolean> {
    const parent = jobs.find(
      (job) => job.name === requestId || job.id === rootJobId,
    );
    const parentResult = await this.removeParentTree(
      parent,
      requestId,
      requeueParent,
    );

    for (const job of jobs) {
      if (!job.id || job.id === parent?.id) continue;
      const attached = parent?.id !== undefined && job.parent?.id === parent.id;
      if (attached && parentResult !== 'active') continue;
      if ((await job.getState()) === 'active') continue;
      await job.remove();
    }
    return parentResult === 'removed';
  }

  private async removeParentTree(
    parent: Job | undefined,
    requestId: string,
    requeueParent: boolean,
  ): Promise<'missing' | 'active' | 'removed' | 'requeued' | 'deferred'> {
    if (!parent?.id) return 'missing';
    if ((await parent.getState()) === 'active') return 'active';

    try {
      if (requeueParent && (await parent.getState()) === 'failed')
        return 'deferred';

      await parent.remove({ removeChildren: true });

      if (requeueParent) {
        await this.requeueCancelledParent(requestId, parent.id, parent.data);
        return 'requeued';
      }

      return 'removed';
    } catch (error) {
      if (!this.isLockedRemoval(error)) throw error;
      // The settled child's failed event retries this reconciliation without
      // splitting an attached tree or occupying a worker while it is active.
      return 'deferred';
    }
  }

  private isLockedRemoval(error: unknown): boolean {
    return (
      error instanceof Error &&
      error.message.includes('locked by another worker')
    );
  }

  /** Re-enter only the parent-owned terminal path, never the cancelled children. */
  private async requeueCancelledParent(
    requestId: string,
    rootJobId: string,
    value: unknown,
  ): Promise<void> {
    const payload = HarnessParentRequestJobPayloadSchema.parse(value);
    await this.queue.add(requestId, payload, { jobId: rootJobId });
  }
}
