import { randomUUID } from 'node:crypto';

import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';

import { REINSTATEMENT_CLAIM_LEASE_MS } from '../../constants/dead-letter.constants.js';

import { ReinstatedJobRecoveryService } from './reinstated-job-recovery.service.js';
import { ReinstatementRepository } from './reinstatement.repository.js';
import type { ReinstatementRecord } from './reinstatement.repository.types.js';
import { ReinstatementQueueService } from './reinstatement-queue.service.js';

/** Renews expired reinstatement leases and routes their retained queue state. */
@Injectable()
export class ReinstatementLeaseService implements OnApplicationBootstrap {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly dlqRepository: ReinstatementRepository,
    private readonly queues: ReinstatementQueueService,
    private readonly recovery: ReinstatedJobRecoveryService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.recoverExpiredClaims();
  }

  /** Recover only expired claims, never ordinary Failed jobs, without polling. */
  async recoverExpiredClaims(): Promise<void> {
    try {
      await this.recoverClaims();
    } catch (error) {
      this.logger.error(ReinstatementLeaseService.name, {
        msg: 'Failed to select reinstatement claims for recovery',
        err: error instanceof Error ? error : new Error(String(error)),
      });
    }
  }

  private async recoverClaims(): Promise<void> {
    const olderThan = new Date(Date.now() - REINSTATEMENT_CLAIM_LEASE_MS);
    const claims = await this.dlqRepository.findExpiredClaims(olderThan);
    for (const record of claims) await this.recoverClaim(record, olderThan);
  }

  private async recoverClaim(
    record: ReinstatementRecord,
    olderThan: Date,
  ): Promise<void> {
    if (!this.queues.hasQueue(record.queueName)) return;

    try {
      const recoveryToken = randomUUID();
      const owned = await this.dlqRepository.renewExpiredClaim(
        record,
        recoveryToken,
        olderThan,
      );

      if (!owned) return;

      const existing = await this.queues.findJob(record, record.jobId);

      if (!existing) {
        await this.recovery.recoverMissing(record, recoveryToken);
        return;
      }

      const marked = await this.queues.markQueued(
        record.id,
        record.jobId,
        recoveryToken,
      );

      if (!marked) return;

      const state = await existing.getState();

      if (state === 'completed')
        await this.recovery.recoverCompleted(record, existing, recoveryToken);
      else if (state === 'failed')
        await this.recovery.recoverFailed(record, existing, recoveryToken);
      // Nonterminal jobs retain their Active lease for normal worker settlement.
    } catch (error) {
      this.logger.error(ReinstatementLeaseService.name, {
        msg: 'Failed to recover reinstatement claim',
        err: error instanceof Error ? error : new Error(String(error)),
        recordId: record.id,
        jobId: record.jobId,
      });
    }
  }
}
