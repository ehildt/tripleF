import { InjectQueue } from '@nestjs/bullmq';
import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Queue } from 'bullmq';

import { QueueConfigService } from '../configs/queue-config.service.js';
import {
  HARNESS_QUEUE,
  HARNESS_WORKER_CONCURRENCY,
} from '../constants/queue.constants.js';

import { mapJobToLive } from './helpers/map-job-to-live.helper.js';

@ApiTags('BullMQ')
@Controller('bullmq')
export class QueueController {
  constructor(
    @InjectQueue(HARNESS_QUEUE)
    private readonly queue: Queue,
    private readonly queueConfigService: QueueConfigService,
  ) {}

  @Get('live')
  async getLiveJobs() {
    const jobs = await this.queue.getJobs([
      'waiting',
      'active',
      'delayed',
      'completed',
      'failed',
    ]);

    return {
      jobs: jobs.map(mapJobToLive),
    };
  }

  @Get('retry-config')
  getRetryConfig() {
    const { config } = this.queueConfigService;
    return {
      attempts: config.defaultJobOptions.attempts,
      backoffDelay: config.defaultJobOptions.backoff.delay,
      backoffType: config.defaultJobOptions.backoff.type,
      workerConcurrency: HARNESS_WORKER_CONCURRENCY,
      failedJobRetryDelayMs: config.failedJobRetryDelayMs,
      failedJobReinstateBatchSize: config.failedJobReinstateBatchSize,
    };
  }
}
