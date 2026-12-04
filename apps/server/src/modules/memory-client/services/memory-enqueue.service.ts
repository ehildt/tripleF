import { InjectQueue } from '@nestjs/bullmq';
import { Inject, Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';
import { Queue } from 'bullmq';

import { VECTORIZE_QUEUE } from '../../queue/constants/queue.constants.js';
import type { MemoryClientConfig } from '../configs/memory-client-config.adapter.js';
import {
  MEMORY_CLIENT_CONFIG,
  MEMORY_PROFILE_JOB,
} from '../constants/memory-client.constants.js';

import { mapVectorizeJob } from './helpers/map-vectorize-job.helper.js';
import type {
  EnqueueTurnInput,
  MemoryProfileJobData,
  VectorizeJobData,
} from './memory-enqueue.service.types.js';

/**
 * Fire-and-forget write path from the harness: enqueues one vectorize job
 * per turn-side (user message, assistant response) onto the shared BullMQ
 * `vectorize` queue. The memory app runs the worker — this producer never
 * waits on embedding or fact extraction. Errors are swallowed — memory is a
 * background concern and must never break the request path.
 */
@Injectable()
export class MemoryEnqueueService {
  constructor(
    private readonly logger: CoreLoggerService,
    @InjectQueue(VECTORIZE_QUEUE) private readonly queue: Queue,
    @Inject(MEMORY_CLIENT_CONFIG) private readonly config: MemoryClientConfig,
  ) {}

  async enqueueTurn(input: EnqueueTurnInput): Promise<void> {
    if (!this.config.enabled) return;
    const memoryPartition = input.memoryPartition ?? input.sessionId;
    // Memory is partition-scoped; without any id there is nowhere to recall
    // from — a request-id fallback would mint one-shot partitions that are
    // never read back.
    if (!memoryPartition) return;
    try {
      const base = {
        memoryPartition,
        sessionId: input.sessionId,
        conversationId: input.conversationId,
        requestId: input.requestId,
        model: input.model,
        numCtx: input.numCtx,
        files: input.files,
        gathered: input.gathered,
      };
      const jobs: VectorizeJobData[] = [];
      if (input.userText?.trim())
        jobs.push({ ...base, role: 'user', text: input.userText });

      if (input.assistantText?.trim())
        jobs.push({ ...base, role: 'assistant', text: input.assistantText });

      if (jobs.length === 0) return;
      await this.queue.addBulk(jobs.map(mapVectorizeJob));
    } catch (error) {
      this.logger.warn(MemoryEnqueueService.name, {
        msg: 'Memory enqueue failed — memory will be skipped',
        err: error instanceof Error ? error : new Error(String(error)),
        requestId: input.requestId,
      });
    }
  }

  /**
   * Cognition profile job: enqueued after every answered turn (subconscious
   * formation). The worker maintains the structured profile + insight records.
   */
  async enqueueProfileJob(data: MemoryProfileJobData): Promise<void> {
    if (!this.config.enabled) return;
    try {
      await this.queue.add(MEMORY_PROFILE_JOB, data);
    } catch (error) {
      this.logger.warn(MemoryEnqueueService.name, {
        msg: 'Memory-profile enqueue failed — update skipped',
        err: error instanceof Error ? error : new Error(String(error)),
        requestId: data.requestId,
      });
    }
  }
}
