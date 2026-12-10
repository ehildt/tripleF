import { Injectable } from '@nestjs/common';

import { HARNESS_QUEUE } from '../../../queue/constants/queue.constants.js';
import { DeadLetterRepository } from '../dead-letter.repository.js';

import type {
  ReinstateOptions,
  ReinstateResult,
} from './job-reinstatement.service.types.js';
import { ReinstatementRepository } from './reinstatement.repository.js';
import type { ReinstatementRecord } from './reinstatement.repository.types.js';
import { ReinstatementClaimService } from './reinstatement-claim.service.js';
import { ReinstatementLeaseService } from './reinstatement-lease.service.js';

/** Selects DLQ work and assembles the result of independent reinstatements. */
@Injectable()
export class JobReinstatementService {
  constructor(
    private readonly dlqRepository: DeadLetterRepository,
    private readonly reinstatementRepository: ReinstatementRepository,
    private readonly claims: ReinstatementClaimService,
    private readonly leases: ReinstatementLeaseService,
  ) {}

  async reinstate(options: ReinstateOptions): Promise<ReinstateResult> {
    await this.leases.recoverExpiredClaims();
    let records: ReinstatementRecord[];

    if (options.ids?.length) {
      const rows = await Promise.all(
        options.ids.map((id) => this.dlqRepository.findById(id)),
      );

      records = rows.filter(
        (record): record is ReinstatementRecord =>
          !!record &&
          (record.status === 'Failed' || record.status === 'Cleared'),
      );
    } else {
      records = await this.reinstatementRepository.findReinstatable({
        limit: options.batchSize ?? 10,
        nextRetryAtBefore: new Date(),
        queueName: HARNESS_QUEUE,
        excludedKinds: [
          'domain-unit',
          'output-dispatch',
          'response-completion',
        ],
      });
    }

    const restored: string[] = [];
    for (const record of records)
      if (await this.claims.reinstate(record)) restored.push(record.id);

    return { restored: restored.length, ids: restored };
  }
}
