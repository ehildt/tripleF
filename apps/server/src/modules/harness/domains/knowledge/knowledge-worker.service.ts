import { Injectable } from '@nestjs/common';
import { buildKnowledgeWorkerPrompt } from '@triplef/agent/prompts';
import type { KnowledgeResult } from '@triplef/agent/schemas';

import type { HarnessDomainResult } from '../../services/execution/domain-result.model.js';
import { createDomainSuccessResult } from '../registry/create-domain-success-result.helper.js';
import type { DomainAvailability } from '../registry/domain-availability.model.js';
import type {
  DomainWorker,
  DomainWorkerExecutionParams,
} from '../registry/domain-worker.model.js';
import { DomainWorkerExecutorService } from '../registry/domain-worker-executor.service.js';

import { mapKnowledgeResult } from './helpers/map-knowledge-result.helper.js';
import { KNOWLEDGE_DOMAIN_DEFINITION } from './knowledge.definition.js';
import { KnowledgeToolProvider } from './knowledge-tool.provider.js';

/** Executes Knowledge search and sequential document continuation with typed results. */
@Injectable()
export class KnowledgeWorkerService implements DomainWorker<KnowledgeResult> {
  readonly definition = KNOWLEDGE_DOMAIN_DEFINITION;

  constructor(
    private readonly tools: KnowledgeToolProvider,
    private readonly executor: DomainWorkerExecutorService,
  ) {}

  /** Knowledge owns encyclopedia enablement rather than a legacy recall gate. */
  resolveAvailability(): DomainAvailability {
    const toolNames = this.tools.getAvailableToolNames();
    return {
      enabled: toolNames.length > 0,
      toolNames,
      ...(toolNames.length === 0 ? { reason: 'disabled' as const } : {}),
    };
  }

  /** Execute Knowledge and map structured passages and document windows. */
  async execute(
    params: DomainWorkerExecutionParams,
  ): Promise<HarnessDomainResult<KnowledgeResult>> {
    const tools = this.tools.createTools();
    const toolNames = Object.keys(tools);

    if (toolNames.length === 0)
      throw new Error('Knowledge unit has no executable encyclopedia tools');

    const execution = await this.executor.execute({
      ...params,
      definition: this.definition,
      tools,
      prompt: buildKnowledgeWorkerPrompt({
        task: params.unit.task,
        toolNames,
        language: params.ctx.language,
      }),
    });

    return createDomainSuccessResult<KnowledgeResult>({
      ctx: params.ctx,
      unit: params.unit,
      definition: this.definition,
      toolResults: execution.toolResults,
      usage: execution.usage,
      output: mapKnowledgeResult(execution.toolResults),
    });
  }
}
