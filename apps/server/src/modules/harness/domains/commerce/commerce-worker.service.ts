import { Injectable } from '@nestjs/common';
import {
  buildCommerceWorkerPrompt,
  formatCurrentTimestamp,
} from '@triplef/agent/prompts';
import type { CommerceResult } from '@triplef/agent/schemas';

import type { HarnessDomainResult } from '../../services/execution/domain-result.model.js';
import { ToolSelectionService } from '../../services/tools/tool-selection.service.js';
import { createDomainSuccessResult } from '../registry/create-domain-success-result.helper.js';
import type { DomainAvailability } from '../registry/domain-availability.model.js';
import type {
  DomainWorker,
  DomainWorkerExecutionParams,
} from '../registry/domain-worker.model.js';
import { DomainWorkerExecutorService } from '../registry/domain-worker-executor.service.js';

import { mapCommerceResult } from './helpers/map-commerce-result.helper.js';
import { COMMERCE_DOMAIN_DEFINITION } from './commerce.definition.js';

/** Commerce-owned shopping and product-offer worker. */
@Injectable()
export class CommerceWorkerService implements DomainWorker<CommerceResult> {
  readonly definition = COMMERCE_DOMAIN_DEFINITION;

  constructor(
    private readonly toolSelection: ToolSelectionService,
    private readonly executor: DomainWorkerExecutorService,
  ) {}

  /** Resolve configured shopping providers. */
  resolveAvailability(): DomainAvailability {
    const tools = this.toolSelection.getDefaultTools();
    const toolNames = (this.definition.tools ?? []).filter((toolName) =>
      Boolean(tools[toolName]),
    );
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
    const availability = this.resolveAvailability();
    const execution = await this.executor.execute({
      ...params,
      definition: this.definition,
      enabledToolNames: availability.toolNames,
      prompt: buildCommerceWorkerPrompt({
        task: params.unit.task,
        toolNames: availability.toolNames,
        language: params.ctx.outputs.intent?.language ?? undefined,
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
