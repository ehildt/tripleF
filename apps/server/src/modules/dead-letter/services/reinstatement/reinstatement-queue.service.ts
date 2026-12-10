import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';
import { type Job, Queue } from 'bullmq';

import {
  HARNESS_QUEUE,
  VECTORIZE_QUEUE,
} from '../../../queue/constants/queue.constants.js';
import { DeadLetterRepository } from '../dead-letter.repository.js';

import { ReinstatementRepository } from './reinstatement.repository.js';
import type { ReinstatementRecord } from './reinstatement.repository.types.js';

/** Owns queue placement and token-fenced acceptance for reinstated jobs. */
@Injectable()
export class ReinstatementQueueService {
  private readonly queues: Map<string, Queue>;

  constructor(
    private readonly logger: CoreLoggerService,
    @InjectQueue(HARNESS_QUEUE)
    private readonly harnessQueue: Queue,
    @InjectQueue(VECTORIZE_QUEUE)
    private readonly vectorizeQueue: Queue,
    private readonly dlqRepository: DeadLetterRepository,
    private readonly reinstatementRepository: ReinstatementRepository,
  ) {
    this.queues = new Map<string, Queue>([
      [HARNESS_QUEUE, this.harnessQueue],
      [VECTORIZE_QUEUE, this.vectorizeQueue],
    ]);
  }

  hasQueue(queueName: string): boolean {
    return this.queues.has(queueName);
  }

  async findJob(
    record: ReinstatementRecord,
    jobId: string,
  ): Promise<Job | undefined> {
    return (
      (await this.queues.get(record.queueName)?.getJob(jobId)) ?? undefined
    );
  }

  /** Distinguish confirmed absence from an uncertain backend lookup. */
  async insertionExists(
    record: ReinstatementRecord,
    jobId: string,
  ): Promise<boolean | undefined> {
    try {
      return Boolean(await this.findJob(record, jobId));
    } catch {
      return undefined;
    }
  }

  /** Keep terminal replacements until lifecycle settlement records the result. */
  async insertReplacement(
    record: ReinstatementRecord,
    jobId: string,
  ): Promise<void> {
    const queue = this.queues.get(record.queueName);

    if (!queue)
      throw new Error(`No reinstatement queue registered: ${record.queueName}`);

    await queue.add(record.jobName, record.payload as never, {
      jobId,
      removeOnComplete: false,
      removeOnFail: false,
    });
  }

  /** Mark accepted work and remove an insertion whose claim was settled away. */
  async settleAcceptance(
    record: ReinstatementRecord,
    jobId: string,
    claimToken: string,
  ): Promise<void> {
    const marked = await this.markQueued(record.id, jobId, claimToken);
    if (!marked) await this.removeSettledInsertion(record, jobId);
  }

  async markQueued(
    id: string,
    jobId: string,
    claimToken: string,
  ): Promise<boolean> {
    try {
      return await this.reinstatementRepository.markReinstatementQueued(
        id,
        jobId,
        claimToken,
      );
    } catch (error) {
      // Unknown marking outcomes retain the lease and the accepted job.
      this.logger.error(ReinstatementQueueService.name, {
        msg: 'Failed to mark a reinstatement replacement as queued',
        err: error instanceof Error ? error : new Error(String(error)),
        recordId: id,
        jobId,
      });
      return true;
    }
  }

  private async removeSettledInsertion(
    record: ReinstatementRecord,
    jobId: string,
  ): Promise<void> {
    const current = await this.dlqRepository.findById(record.id);
    if (current?.status === 'Active' && current.jobId === jobId) return;
    const inserted = await this.findJob(record, jobId);
    if (!inserted || (await inserted.getState()) === 'active') return;
    await inserted.remove();
  }
}
