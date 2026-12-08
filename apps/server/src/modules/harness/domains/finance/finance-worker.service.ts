import { Injectable } from '@nestjs/common';
import {
  buildFinanceWorkerPrompt,
  formatCurrentTimestamp,
} from '@triplef/agent/prompts';
import type { FinanceResult } from '@triplef/agent/schemas';

import type { HarnessDomainResult } from '../../services/execution/domain-result.model.js';
import { createDomainSuccessResult } from '../registry/create-domain-success-result.helper.js';
import type { DomainAvailability } from '../registry/domain-availability.model.js';
import type {
  DomainWorker,
  DomainWorkerExecutionParams,
} from '../registry/domain-worker.model.js';
import { DomainWorkerExecutorService } from '../registry/domain-worker-executor.service.js';

import { mapFinanceResult } from './helpers/map-finance-result.helper.js';
import type { FinanceChartInput } from './helpers/map-finance-result.helper.types.js';
import { FINANCE_DOMAIN_DEFINITION } from './finance.definition.js';
import { FinanceCapabilityService } from './finance-capability.service.js';

/** Finance-owned EODHD execution, cached capability policy, and chart references. */
@Injectable()
export class FinanceWorkerService implements DomainWorker<FinanceResult> {
  readonly definition = FINANCE_DOMAIN_DEFINITION;

  constructor(
    private readonly capabilities: FinanceCapabilityService,
    private readonly executor: DomainWorkerExecutorService,
  ) {}

  /** Resolve cached EODHD endpoint availability through the Finance owner. */
  resolveAvailability(): DomainAvailability {
    const toolNames = this.capabilities.getEnabledToolNames();
    return {
      enabled: toolNames.length > 0,
      toolNames,
      ...(toolNames.length === 0
        ? { reason: 'missing-credentials' as const }
        : {}),
    };
  }

  /** Execute Finance while streaming chart data and retaining only stable references. */
  async execute(
    params: DomainWorkerExecutionParams,
  ): Promise<HarnessDomainResult<FinanceResult>> {
    const availability = this.resolveAvailability();
    const charts: FinanceChartInput[] = [];
    const execution = await this.executor.execute({
      ...params,
      definition: this.definition,
      enabledToolNames: availability.toolNames,
      prompt: buildFinanceWorkerPrompt({
        task: params.unit.task,
        toolNames: availability.toolNames,
        language: params.ctx.outputs.intent?.language ?? undefined,
        currentTimestamp: formatCurrentTimestamp(),
      }),
      onChartData: (toolName, chartData) => {
        charts.push({
          toolName,
          chartData,
          reference: `${params.ctx.requestId}/${params.unit.id}/chart/${charts.length}`,
        });
        params.onChartData?.(toolName, chartData);
      },
    });
    return createDomainSuccessResult<FinanceResult>({
      ctx: params.ctx,
      unit: params.unit,
      definition: this.definition,
      toolResults: execution.toolResults,
      usage: execution.usage,
      output: mapFinanceResult(execution.toolResults, charts),
    });
  }
}
