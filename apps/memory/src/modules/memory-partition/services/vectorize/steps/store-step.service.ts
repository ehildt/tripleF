import { Inject, Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';

import { MemoryInsertLedgerRepository } from '../../../../persistence/services/memory-insert-ledger.repository.js';
import { VECTOR_DATABASE_CONFIG } from '../../../../vector-database/constants/vector-database.constants.js';
import type { VectorDatabaseConfig } from '../../../../vector-database/models/vector-database-config.model.js';
import { MemoryRepository } from '../../../../vector-database/services/memory.repository.js';
import { MemoryEnqueueService } from '../../../../vector-database/services/memory-enqueue.service.js';
import { MemoryOverridesService } from '../../../../vector-database/services/memory-overrides.service.js';
import type { VectorizeContext } from '../vectorize-context.types.js';
import type { VectorizeStepHandler } from '../vectorize-step.types.js';

import { mapFactToPoint } from './helpers/map-fact-to-point.helper.js';
import { mapPointToLedgerRow } from './helpers/map-point-to-ledger-row.helper.js';
import { mapPointToLog } from './helpers/map-point-to-log.helper.js';

/**
 * 'store' — assemble one point per extracted fact and upsert. The id is
 * deterministic (seeded on partition + role + fact text), so the same fact
 * restated later overwrites in place — even across browser sessions when a
 * custom partition id is set. The extraction's topic tags land on every point
 * of the turn-side, powering topic-filtered recall.
 */
@Injectable()
export class StoreStepService implements VectorizeStepHandler {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly memoryRepository: MemoryRepository,
    private readonly ledger: MemoryInsertLedgerRepository,
    private readonly memoryEnqueue: MemoryEnqueueService,
    private readonly overrides: MemoryOverridesService,
    @Inject(VECTOR_DATABASE_CONFIG)
    private readonly config: VectorDatabaseConfig,
  ) {}

  async execute(ctx: VectorizeContext): Promise<void> {
    const extraction = ctx.outputs.extraction ?? {
      remember: false,
      facts: [],
      tags: [],
    };
    const vectors = ctx.outputs.vectors ?? [];

    const points = extraction.facts.map((fact, index) =>
      mapFactToPoint(
        fact,
        index,
        vectors,
        extraction,
        ctx.memoryPartition,
        ctx.role,
      ),
    );
    if (points.length === 0) return;

    await this.memoryRepository.upsertBatch({
      memoryPartition: ctx.memoryPartition,
      role: ctx.role,
      sessionId: ctx.sessionId,
      conversationId: ctx.conversationId,
      requestId: ctx.requestId,
      files: ctx.files,
      points,
    });
    this.logger.info(StoreStepService.name, {
      msg: 'Memory points stored',
      jobId: ctx.jobId,
      requestId: ctx.requestId,
      step: 'store',
      points: points.map(mapPointToLog),
      count: points.length,
    });

    // Ledger: one row per stored point — the sweep's incremental input.
    // Warn-and-continue: missing ledger rows degrade to no-sweep-coverage,
    // never a failed write.
    try {
      await this.ledger.insertMany(
        points.map((point) =>
          mapPointToLedgerRow(
            point,
            ctx.memoryPartition,
            ctx.role,
            ctx.requestId,
          ),
        ),
      );
      // Auto-trigger: cross the pending threshold → enqueue a consolidation
      // sweep. Fixed jobId per partition dedupes concurrent enqueues in BullMQ.
      if (
        (await this.ledger.countPending(ctx.memoryPartition)) >=
        this.config.consolidateThreshold
      ) {
        const consolidateModel = this.overrides.getConsolidateModel();
        if (!consolidateModel) {
          this.logger.warn(StoreStepService.name, {
            msg: 'Consolidation auto-trigger skipped: no model (set MEMORY_CONSOLIDATE_MODEL or a client override)',
            jobId: ctx.jobId,
            requestId: ctx.requestId,
            step: 'store',
          });
        } else {
          await this.memoryEnqueue.enqueueConsolidateJob({
            memoryPartition: ctx.memoryPartition,
            model: consolidateModel,
          });
        }
      }
    } catch (error) {
      this.logger.warn(StoreStepService.name, {
        msg: 'Memory ledger write/auto-trigger skipped',
        jobId: ctx.jobId,
        requestId: ctx.requestId,
        step: 'store',
        err: error instanceof Error ? error : new Error(String(error)),
      });
    }
  }
}
