import { Injectable } from '@nestjs/common';

import type { DomainUnitExecutionRecord } from './domain-execution-record.model.js';
import { DomainResultCollectorService } from './domain-result-collector.service.js';
import { DomainUnitExecutionService } from './domain-unit-execution.service.js';
import type {
  ExecuteWorkflowParams,
  ExecuteWorkflowResult,
} from './execute-workflow.service.types.js';

/** Sequences explicit units in compiler order and performs one parent-owned merge. */
@Injectable()
export class ExecuteWorkflowService {
  constructor(
    private readonly unitExecution: DomainUnitExecutionService,
    private readonly collector: DomainResultCollectorService,
  ) {}

  /** Execute no reactive work, scheduler, polling, or request-local promise pool. */
  async execute(params: ExecuteWorkflowParams): Promise<ExecuteWorkflowResult> {
    const records = new Map<string, DomainUnitExecutionRecord>();
    for (const unit of params.ctx.outputs.selectedPlan) {
      if (unit.activation !== 'classifier' || !unit.required) continue;
      const record = await this.unitExecution.execute({
        parent: params.ctx,
        unit,
        records,
        onToolEvent: params.onToolEvent,
        onChartData: params.onChartData,
      });
      records.set(unit.id, record);
    }
    return this.collector.collect({ ctx: params.ctx, records });
  }
}
