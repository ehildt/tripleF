import { Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';

import { EncyclopediaLedgerRepository } from '../../persistence/services/encyclopedia-ledger.repository.js';
import type { EncyclopediaSweepJobData } from '../../vector-database/models/memory.model.js';
import { EncyclopediaRepository } from '../../vector-database/services/encyclopedia.repository.js';

import { latestHash } from './helpers/latest-hash.helper.js';

/** Hard cap on pending documents processed per run (mirrors the memory sweep). */
const MAX_PENDING_PER_RUN = 500;

/**
 * Encyclopedia supersede sweep job handler (vectorize queue): heals orphaned
 * old-hash chunks left by a crashed supersede. Deterministic — for each
 * pending ledger row, if the url's current stored hash differs from the
 * row's hash, delete the superseded chunks; then mark swept. No model, no
 * adjudication: sourced chunks carry provenance, so cross-url duplicates are
 * never merged or deleted here (dedupe happens at retrieval time).
 *
 * Failure philosophy (matches the memory sweep): Qdrant/Postgres errors
 * propagate to BullMQ (retry); rows are marked swept only after processing,
 * so a crash mid-run resumes from the oldest unswept row.
 */
@Injectable()
export class EncyclopediaSweepService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly ledger: EncyclopediaLedgerRepository,
    private readonly repository: EncyclopediaRepository,
  ) {}

  async execute(data: EncyclopediaSweepJobData): Promise<void> {
    const limit = Math.min(data.limit ?? 100, MAX_PENDING_PER_RUN);
    const pending = await this.ledger.listPending(limit);
    if (pending.length === 0) {
      this.logger.debug(EncyclopediaSweepService.name, {
        msg: 'Encyclopedia consolidate: nothing pending',
      });
      return;
    }

    let healed = 0;
    for (const row of pending) {
      const existing = await this.repository.scrollByUrl(row.url);
      const currentHash = latestHash(existing);
      if (currentHash && currentHash !== row.contentHash) {
        if (data.dryRun) {
          this.logger.info(EncyclopediaSweepService.name, {
            msg: 'Encyclopedia consolidate would heal a superseded document',
            dryRun: true,
            url: row.url,
            previousHash: row.contentHash,
            currentHash,
          });
          continue;
        }
        await this.repository.deleteByUrlExcludingHash(row.url, currentHash);
        healed++;
      }
    }

    if (!data.dryRun) {
      await this.ledger.markSwept(pending.map((row) => row.id));
    }

    this.logger.info(EncyclopediaSweepService.name, {
      msg: 'Encyclopedia consolidate completed',
      processed: pending.length,
      healed,
      dryRun: data.dryRun === true,
    });
  }
}
