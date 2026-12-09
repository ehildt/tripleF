import { Injectable } from '@nestjs/common';

import { createDomainOutputEvent } from '../../domains/registry/create-domain-output-event.helper.js';
import { createDomainUnitContext } from '../../domains/registry/create-domain-unit-context.helper.js';
import { DomainRegistryService } from '../../domains/registry/domain-registry.service.js';
import { createDomainAvailabilityRequest } from '../../helpers/planning/create-domain-availability-request.helper.js';

import type { DomainUnitExecutionRecord } from './domain-execution-record.model.js';
import type { ExecuteDomainUnitParams } from './domain-unit-execution.service.types.js';

/** Resolves and executes exactly one isolated explicit domain unit. */
@Injectable()
export class DomainUnitExecutionService {
  constructor(private readonly registry: DomainRegistryService) {}

  /** Validate handoffs, execute the worker, and create its reference-only output event. */
  async execute(
    params: ExecuteDomainUnitParams,
  ): Promise<DomainUnitExecutionRecord> {
    const worker = this.registry.resolveWorker({
      domain: params.unit.domain,
      activation: params.unit.activation,
      request: createDomainAvailabilityRequest(params.parent),
    });

    const ctx = createDomainUnitContext({
      parent: params.parent,
      unit: params.unit,
      definition: worker.definition,
      records: params.records,
    });

    const result = await worker.execute({
      ctx,
      unit: params.unit,
      onToolEvent: params.onToolEvent
        ? (event) =>
            params.onToolEvent?.({
              ...event,
              unitId: ctx.unitId,
              domain: ctx.domain,
            })
        : undefined,
      onChartData: params.onChartData,
    });

    if (result.status !== 'done')
      throw new Error(
        `Required domain unit ${params.unit.id} finished without output (${result.status})`,
      );

    const event = createDomainOutputEvent({
      requestId: params.parent.requestId,
      unit: params.unit,
      definition: worker.definition,
      result,
      occurredAt: new Date().toISOString(),
    });

    return { result, event };
  }
}
