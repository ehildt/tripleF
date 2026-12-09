import { Injectable } from '@nestjs/common';
import {
  buildCommerceWorkerPrompt,
  formatCurrentTimestamp,
} from '@triplef/agent/prompts';
import type { CommerceResult } from '@triplef/agent/schemas';

import type { HarnessDomainResult } from '../../services/execution/domain-result.model.js';
import { createDomainSuccessResult } from '../registry/create-domain-success-result.helper.js';
import type { DomainAvailability } from '../registry/domain-availability.model.js';
import type {
  DomainWorker,
  DomainWorkerExecutionParams,
} from '../registry/domain-worker.model.js';
import { DomainWorkerExecutorService } from '../registry/domain-worker-executor.service.js';

import { mapCommerceResult } from './helpers/map-commerce-result.helper.js';
import { COMMERCE_DOMAIN_DEFINITION } from './commerce.definition.js';
import { CommerceToolProvider } from './commerce-tool.provider.js';

/** Commerce-owned shopping and product-offer worker. */
@Injectable()
export class CommerceWorkerService implements DomainWorker<CommerceResult> {
  readonly definition = COMMERCE_DOMAIN_DEFINITION;

  constructor(
    private readonly tools: CommerceToolProvider,
    private readonly executor: DomainWorkerExecutorService,
  ) {}

  /** Resolve configured shopping providers. */
  resolveAvailability(): DomainAvailability {
    const toolNames = this.tools.getAvailableToolNames();
    return {
      enabled: toolNames.length > 0,
      toolNames,
      ...(toolNames.length === 0
        ? { reason: 'missing-credentials' as const }
        : {}),
    };
  }

  /** Execute Commerce and validate compact shopping offers. */
  async execute(
    params: DomainWorkerExecutionParams,
  ): Promise<HarnessDomainResult<CommerceResult>> {
    const tools = this.tools.createTools(params.ctx);
    const toolNames = Object.keys(tools);
    if (toolNames.length === 0)
      throw new Error('Commerce unit has no executable shopping providers');

    const execution = await this.executor.execute({
      ...params,
      definition: this.definition,
      tools,
      prompt: buildCommerceWorkerPrompt({
        task: params.unit.task,
        toolNames,
        language: params.ctx.language,
        currentTimestamp: formatCurrentTimestamp(),
      }),
    });

    return createDomainSuccessResult<CommerceResult>({
      ctx: params.ctx,
      unit: params.unit,
      definition: this.definition,
      toolResults: execution.toolResults,
      usage: execution.usage,
      output: mapCommerceResult(execution.toolResults),
    });
  }
}
