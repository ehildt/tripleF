import { Injectable } from '@nestjs/common';
import { buildMemoryWorkerPrompt } from '@triplef/agent/prompts';
import type { MemoryResult } from '@triplef/agent/schemas';

import type { HarnessDomainResult } from '../../services/execution/domain-result.model.js';
import { createDomainSuccessResult } from '../registry/create-domain-success-result.helper.js';
import type { DomainAvailability } from '../registry/domain-availability.model.js';
import type {
  DomainWorker,
  DomainWorkerExecutionParams,
} from '../registry/domain-worker.model.js';
import { DomainWorkerExecutorService } from '../registry/domain-worker-executor.service.js';

import { mapMemoryResult } from './helpers/map-memory-result.helper.js';
import { MEMORY_DOMAIN_DEFINITION } from './memory.definition.js';
import { MemoryToolProvider } from './memory-tool.provider.js';

/** Executes scoped Memory recall and explicit mutations with structured results. */
@Injectable()
export class MemoryWorkerService implements DomainWorker<MemoryResult> {
  readonly definition = MEMORY_DOMAIN_DEFINITION;

  constructor(
    private readonly tools: MemoryToolProvider,
    private readonly executor: DomainWorkerExecutorService,
  ) {}

  /** Memory is available only when its application and scoped tools are enabled. */
  resolveAvailability(): DomainAvailability {
    const toolNames = this.tools.getAvailableToolNames();
    return {
      enabled: toolNames.length > 0,
      toolNames,
      ...(toolNames.length === 0 ? { reason: 'disabled' as const } : {}),
    };
  }

  /** Execute the Memory loop and map structured recall and mutation envelopes. */
  async execute(
    params: DomainWorkerExecutionParams,
  ): Promise<HarnessDomainResult<MemoryResult>> {
    // Until the typed memory.task grant is consumed, execution is recall-only.
    const tools = this.tools.createReadOnlyTools(params.ctx);
    const toolNames = Object.keys(tools);

    if (toolNames.length === 0)
      throw new Error('Memory unit has no executable scoped tools');

    const execution = await this.executor.execute({
      ...params,
      definition: this.definition,
      tools,
      prompt: buildMemoryWorkerPrompt({
        task: params.unit.task,
        toolNames,
        language: params.ctx.language,
      }),
    });

    return createDomainSuccessResult<MemoryResult>({
      ctx: params.ctx,
      unit: params.unit,
      definition: this.definition,
      toolResults: execution.toolResults,
      usage: execution.usage,
      output: mapMemoryResult(execution.toolResults),
    });
  }
}
