import { Injectable } from '@nestjs/common';

import { ObjectStorageService } from '../../../../object-storage/services/object-storage.service.js';
import { DomainRegistryService } from '../../../domains/registry/domain-registry.service.js';
import { HandoffRepository } from '../../publication/handoff.repository.js';
import { DomainPlanRepository } from '../../runs/plan/domain-plan.repository.js';
import type { DomainUnitExecutionRecord } from '../domain-execution-record.model.js';

import { indexDomainUnitChildReceipts } from './helpers/index-domain-unit-child-receipts.helper.js';
import { restoreDomainUnitRecord } from './helpers/restore-domain-unit-record.helper.js';
import type { RestoreHarnessDomainResultsParams } from './durable-domain-result.service.types.js';

/** Restores authoritative durable records with compact BullMQ receipt hints. */
@Injectable()
export class DurableDomainResultService {
  constructor(
    private readonly plans: DomainPlanRepository,
    private readonly handoffs: HandoffRepository,
    private readonly domains: DomainRegistryService,
    private readonly objectStorage: ObjectStorageService,
  ) {}

  /** Restore all completed units sequentially without trusting queue retention. */
  async restore(
    params: RestoreHarnessDomainResultsParams,
  ): Promise<ReadonlyMap<string, DomainUnitExecutionRecord>> {
    const { ctx } = params;

    if (!ctx.rootJobId)
      throw new Error('Durable result restoration requires a root job');

    const receipts = indexDomainUnitChildReceipts({
      requestId: ctx.requestId,
      rootJobId: ctx.rootJobId,
      values: params.receipts ?? [],
    });

    const units = await this.plans.listUnits(ctx.requestId);
    const definitions = this.domains
      .getSnapshot()
      .registrations.map(({ registration }) => registration.definition);

    const records = new Map<string, DomainUnitExecutionRecord>();

    for (const unit of units) {
      if (unit.state !== 'done') continue;
      if (!unit.outputRef)
        throw new Error(`Durable domain unit ${unit.unitId} has no outputRef`);

      const definition = definitions.find(
        (candidate) => candidate.domain === unit.domain,
      );

      if (!definition)
        throw new Error(`No registered producer domain for ${unit.domain}`);

      const handoff = await this.handoffs.findHandoff({
        requestId: ctx.requestId,
        outputRef: unit.outputRef,
        now: new Date(),
      });

      if (!handoff)
        throw new Error(
          `Durable domain handoff is missing or expired for ${unit.unitId}`,
        );

      let record = restoreDomainUnitRecord({
        requestId: ctx.requestId,
        unit,
        handoff,
        definition,
        receipt: receipts.get(unit.unitId),
      });

      record = await this.restoreArtifacts(ctx, record);
      records.set(unit.unitId, record);
    }

    return records;
  }

  private async restoreArtifacts(
    ctx: RestoreHarnessDomainResultsParams['ctx'],
    record: DomainUnitExecutionRecord,
  ): Promise<DomainUnitExecutionRecord> {
    const processedMeta = record.result.effects?.processedMeta;
    if (!processedMeta) return record;

    if (record.result.domain !== 'vision')
      throw new Error(
        `Only Vision can restore processed artifacts for ${record.result.unitId}`,
      );

    const downloaded = await this.objectStorage.downloadBuffers(
      ctx.sessionId,
      ctx.filters.conversationId,
      processedMeta,
    );

    if (downloaded.buffers.length !== processedMeta.length)
      throw new Error(
        `Durable Vision artifacts are incomplete for ${record.result.unitId}`,
      );

    record.result.effects = {
      ...record.result.effects,
      buffers: downloaded.buffers,
    };

    return record;
  }
}
