import { Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';
import type { Job } from 'bullmq';

/** Removes settled BullMQ jobs without masking their durable outcome. */
@Injectable()
export class RetainedJobRemovalService {
  constructor(private readonly logger: CoreLoggerService) {}

  async remove(job: Job): Promise<void> {
    try {
      await job.remove();
    } catch (error) {
      this.logger.error(RetainedJobRemovalService.name, {
        msg: 'Failed to remove dead job from BullMQ',
        err: error instanceof Error ? error : new Error(String(error)),
        queueName: job.queueName,
        jobId: job.id,
      });
    }
  }
}
