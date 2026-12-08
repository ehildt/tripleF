import { Inject, Injectable } from '@nestjs/common';
import {
  buildResearchWorkerPrompt,
  formatCurrentTimestamp,
} from '@triplef/agent/prompts';
import type { ResearchResult } from '@triplef/agent/schemas';
import { MEMORY_TOOL_NAMES } from '@triplef/agent/schemas';

import type { MemoryClientConfig } from '../../../memory-client/configs/memory-client-config.adapter.js';
import { MEMORY_CLIENT_CONFIG } from '../../../memory-client/constants/memory-client.constants.js';
import type { HarnessDomainResult } from '../../services/execution/domain-result.model.js';
import { ToolSelectionService } from '../../services/tools/tool-selection.service.js';
import { createDomainSuccessResult } from '../registry/create-domain-success-result.helper.js';
import type { DomainAvailability } from '../registry/domain-availability.model.js';
import type {
  DomainWorker,
  DomainWorkerExecutionParams,
} from '../registry/domain-worker.model.js';
import { DomainWorkerExecutorService } from '../registry/domain-worker-executor.service.js';

import { mapResearchResult } from './helpers/map-research-result.helper.js';
import { RESEARCH_DOMAIN_DEFINITION } from './research.definition.js';
import { SearchResultAutoFetchService } from './search-result-auto-fetch.service.js';

/** Research-owned web/news/fetch/scrape execution and deterministic result fetching. */
@Injectable()
export class ResearchWorkerService implements DomainWorker<ResearchResult> {
  readonly definition = RESEARCH_DOMAIN_DEFINITION;

  constructor(
    @Inject(MEMORY_CLIENT_CONFIG)
    private readonly memoryConfig: MemoryClientConfig,
    private readonly toolSelection: ToolSelectionService,
    private readonly executor: DomainWorkerExecutorService,
    private readonly autoFetch: SearchResultAutoFetchService,
  ) {}

  /** Resolve provider research tools and explicitly inherited shared tools. */
  resolveAvailability(): DomainAvailability {
    const tools = this.toolSelection.getDefaultTools();
    const ownedTools = (this.definition.tools ?? []).filter((toolName) =>
      Boolean(tools[toolName]),
    );
    const inheritedTools = (this.definition.inheritedTools ?? []).filter(
      (toolName) =>
        Boolean(tools[toolName]) ||
        (this.memoryConfig.enabled &&
          (MEMORY_TOOL_NAMES as readonly string[]).includes(toolName)),
    );
    const toolNames = [...ownedTools, ...inheritedTools];
    return {
      enabled: ownedTools.length > 0,
      toolNames,
      ...(ownedTools.length === 0
        ? { reason: 'missing-credentials' as const }
        : {}),
    };
  }

  /** Execute Research, auto-fetch eligible results, and validate compact sources. */
  async execute(
    params: DomainWorkerExecutionParams,
  ): Promise<HarnessDomainResult<ResearchResult>> {
    const availability = this.resolveAvailability();
    const intent = params.ctx.outputs.intent;
    if (!intent) throw new Error('Research execution requires an intent');
    const execution = await this.executor.execute({
      ...params,
      definition: this.definition,
      enabledToolNames: availability.toolNames,
      prompt: buildResearchWorkerPrompt({
        task: params.unit.task,
        toolNames: availability.toolNames,
        language: intent.language ?? undefined,
        currentTimestamp: formatCurrentTimestamp(),
      }),
    });
    const fetched = await this.autoFetch.fetchSearchResultPages({
      ctx: params.ctx,
      intent,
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
