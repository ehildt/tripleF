import { Injectable } from '@nestjs/common';

import { DomainUnitDispatchService } from './dispatch/domain-unit-dispatch.service.js';
import { DurableDomainResultService } from './durable/durable-domain-result.service.js';
import { DomainResultCollectorService } from './domain-result-collector.service.js';
import type {
  ExecuteWorkflowOutcome,
  ExecuteWorkflowParams,
} from './execute-workflow.service.types.js';

/** Dispatches required units and performs one durable plan-ordered parent merge. */
@Injectable()
export class ExecuteWorkflowService {
  constructor(
    private readonly dispatch: DomainUnitDispatchService,
    private readonly durableResults: DurableDomainResultService,
    private readonly collector: DomainResultCollectorService,
  ) {}

  /** Use BullMQ children for multi-unit work; never wait on local child promises. */
  async execute(
    params: ExecuteWorkflowParams,
  ): Promise<ExecuteWorkflowOutcome> {
    const { ctx } = params;

    if (!ctx.rootJobId)
      throw new Error('Durable domain dispatch requires a root job');

    for (const unit of ctx.outputs.selectedPlan) {
      if (!unit.required) continue;
      await this.dispatch.ensureEligible({
        requestId: ctx.requestId,
        rootJobId: ctx.rootJobId,
        unitId: unit.id,
        activation: unit.activation,
      });
    }

    const records = await this.durableResults.restore({
      ctx,
      receipts: ctx.childReceipts,
    });

    const waiting = ctx.outputs.selectedPlan.some(
      (unit) => unit.required && !records.has(unit.id),
    );

    if (waiting) return { status: 'waiting' };

    return {
      status: 'completed',
      result: this.collector.collect({ ctx, records }),
    };
  }
}
