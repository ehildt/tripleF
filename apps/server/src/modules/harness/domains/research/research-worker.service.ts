import { Injectable } from '@nestjs/common';
import {
  buildResearchWorkerPrompt,
  formatCurrentTimestamp,
} from '@triplef/agent/prompts';
import type { ResearchResult } from '@triplef/agent/schemas';

import type { HarnessDomainResult } from '../../services/execution/domain-result.model.js';
import { createDomainSuccessResult } from '../registry/create-domain-success-result.helper.js';
import type { DomainAvailability } from '../registry/domain-availability.model.js';
import type {
  DomainWorker,
  DomainWorkerExecutionParams,
} from '../registry/domain-worker.model.js';
import { DomainWorkerExecutorService } from '../registry/domain-worker-executor.service.js';

import { mapResearchResult } from './helpers/map-research-result.helper.js';
import { RESEARCH_DOMAIN_DEFINITION } from './research.definition.js';
import { ResearchToolProvider } from './research-tool.provider.js';
import { SearchResultAutoFetchService } from './search-result-auto-fetch.service.js';

/** Research-owned web/news/fetch/scrape execution and deterministic result fetching. */
@Injectable()
export class ResearchWorkerService implements DomainWorker<ResearchResult> {
  readonly definition = RESEARCH_DOMAIN_DEFINITION;

  constructor(
    private readonly tools: ResearchToolProvider,
    private readonly executor: DomainWorkerExecutorService,
    private readonly autoFetch: SearchResultAutoFetchService,
  ) {}

  /** Resolve provider research tools and explicitly inherited shared tools. */
  resolveAvailability(): DomainAvailability {
    const toolNames = this.tools.getAvailableToolNames();
    const enabled = (this.definition.enablingTools ?? []).some((toolName) =>
      toolNames.includes(toolName),
    );

    return {
      enabled,
      toolNames,
      ...(!enabled ? { reason: 'missing-credentials' as const } : {}),
    };
  }

  /** Execute Research, auto-fetch eligible results, and validate compact sources. */
  async execute(
    params: DomainWorkerExecutionParams,
  ): Promise<HarnessDomainResult<ResearchResult>> {
    const tools = this.tools.createTools(params.ctx);
    const toolNames = Object.keys(tools);

    if (
      !(this.definition.enablingTools ?? []).some((toolName) =>
        toolNames.includes(toolName),
      )
    )
      throw new Error('Research requires at least one owned research provider');

    const execution = await this.executor.execute({
      ...params,
      definition: this.definition,
      tools,
      prompt: buildResearchWorkerPrompt({
        task: params.unit.task,
        toolNames,
        language: params.ctx.language,
        currentTimestamp: formatCurrentTimestamp(),
      }),
    });

    const fetched = await this.autoFetch.fetchSearchResultPages({
      ctx: params.ctx,
      executedTools: execution.toolResults.map((result) => result.toolName),
      toolResults: execution.toolResults,
      onToolEvent: params.onToolEvent,
    });

    const toolResults = [...execution.toolResults, ...fetched];
    return createDomainSuccessResult<ResearchResult>({
      ctx: params.ctx,
      unit: params.unit,
      definition: this.definition,
      toolResults,
      usage: execution.usage,
      output: mapResearchResult(toolResults),
    });
  }
}
