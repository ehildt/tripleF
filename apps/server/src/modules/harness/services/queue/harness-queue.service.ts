import { MultipartFile } from '@fastify/multipart';
import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';
import { Job, Queue } from 'bullmq';

import { ObjectStorageService } from '../../../object-storage/services/object-storage.service.js';
import { HARNESS_QUEUE } from '../../../queue/constants/queue.constants.js';
import { FastifyMultipartDataWithFiltersReq } from '../../dtos/harness-job.dto.js';
import { mapFilePayload } from '../helpers/map-file-payload.helper.js';

import { HarnessCancellationService } from './harness-cancellation.service.js';

@Injectable()
export class HarnessQueueService {
  constructor(
    private readonly logger: CoreLoggerService,
    @InjectQueue(HARNESS_QUEUE)
    private readonly queue: Queue,
    private readonly objectStorage: ObjectStorageService,
    private readonly cancellationService: HarnessCancellationService,
  ) {}

  async toFilePayloads(
    images: Array<MultipartFile>,
    providedHashes?: string[],
    fingerprint = true,
  ) {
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

    const payload = {
      meta: req.meta.filter(Boolean),
      filters: req.filters,
    };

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
    const aborted = this.cancellationService.cancel(requestId);

    try {
      const jobs = await this.queue.getJobs(['waiting', 'delayed']);
      const job = jobs.find((j) => j.name === requestId);
      if (job) {
        await job.remove();
        await this.objectStorage.deleteBuffers(requestId);
        return true;
      }
    } catch (err) {
      this.logger.error(HarnessQueueService.name, {
        msg: 'Failed to cancel job',
        requestId,
        step: 'queue',
        err: err instanceof Error ? err : new Error(String(err)),
      });
    }

    return aborted;
  }
}
