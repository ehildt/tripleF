import { Injectable } from '@nestjs/common';

import { ObsidianCurationService } from '../../domains/obsidian/obsidian-curation.service.js';
import { SearchResultAutoFetchService } from '../../domains/research/search-result-auto-fetch.service.js';
import { ImagePlanExecutionService } from '../../domains/vision/image-plan-execution.service.js';

import type {
  ExecuteWorkflowParams,
  ExecuteWorkflowResult,
} from './execute-workflow.service.types.js';
import { LegacyToolExecutionService } from './legacy-tool-execution.service.js';

/** Coordinates image preparation, the temporary global call, Research auto-fetch, and curation. */
@Injectable()
export class ExecuteWorkflowService {
  constructor(
    private readonly imagePlanExecution: ImagePlanExecutionService,
    private readonly legacyToolExecution: LegacyToolExecutionService,
    private readonly searchResultAutoFetch: SearchResultAutoFetchService,
    private readonly obsidianCuration: ObsidianCurationService,
  ) {}

  /** Run the execute phase and return its complete output. */
  async execute(params: ExecuteWorkflowParams): Promise<ExecuteWorkflowResult> {
    const preparation = await this.imagePlanExecution.prepareImages({
      ctx: params.ctx,
      intent: params.intent,
    });
    const execution = await this.legacyToolExecution.execute({
      ctx: params.ctx,
      intent: params.intent,
      images: preparation,
      onToolEvent: params.onToolEvent,
      onChartData: params.onChartData,
    });
    const autoFetched = await this.searchResultAutoFetch.fetchSearchResultPages(
      {
        ctx: params.ctx,
        intent: params.intent,
        toolResults: execution.toolResults,
        onToolEvent: params.onToolEvent,
      },
    );
    const toolResults = [...execution.toolResults, ...autoFetched];
    const curation = await this.obsidianCuration.curateVault({
      ctx: params.ctx,
      intent: params.intent,
      researchResults: toolResults,
      onToolEvent: params.onToolEvent,
    });
    const images = await this.imagePlanExecution.generateRequestedVariants({
      ctx: params.ctx,
      preparation,
      toolRequestedVariants: execution.toolRequestedVariants,
    });

    const inputTokens = execution.inputTokens + curation.inputTokens;
    const outputTokens = execution.outputTokens + curation.outputTokens;
    return {
      ...images,
      toolResults: [...toolResults, ...curation.toolResults],
      inputTokens: inputTokens || undefined,
      outputTokens: outputTokens || undefined,
      obsidianWorkingNotePath: curation.workingNotePath,
      obsidianConversationFolder: curation.conversationFolder,
      obsidianClarification: curation.clarification,
    };
  }
}
