import { Injectable } from '@nestjs/common';

import { ObsidianCurationService } from '../obsidian/obsidian-curation.service.js';
import { ResearchExecutionService } from '../research/research-execution.service.js';
import { ImagePlanExecutionService } from '../vision/image-plan-execution.service.js';

import type {
  ExecuteWorkflowParams,
  ExecuteWorkflowResult,
} from './execute-workflow.service.types.js';

/** Composes image preparation, research, curation, and variant generation. */
@Injectable()
export class ExecuteWorkflowService {
  constructor(
    private readonly imagePlanExecution: ImagePlanExecutionService,
    private readonly researchExecution: ResearchExecutionService,
    private readonly obsidianCuration: ObsidianCurationService,
  ) {}

  /** Run the execute phase and return its complete output. */
  async execute(params: ExecuteWorkflowParams): Promise<ExecuteWorkflowResult> {
    const preparation = await this.imagePlanExecution.prepareImages({
      ctx: params.ctx,
      intent: params.intent,
    });
    const research = await this.researchExecution.executeResearch({
      ctx: params.ctx,
      intent: params.intent,
      images: preparation,
      onToolEvent: params.onToolEvent,
      onChartData: params.onChartData,
    });
    const curation = await this.obsidianCuration.curateVault({
      ctx: params.ctx,
      intent: params.intent,
      researchResults: research.toolResults,
      onToolEvent: params.onToolEvent,
    });
    const images = await this.imagePlanExecution.generateRequestedVariants({
      ctx: params.ctx,
      preparation,
      toolRequestedVariants: research.toolRequestedVariants,
    });

    const inputTokens = research.inputTokens + curation.inputTokens;
    const outputTokens = research.outputTokens + curation.outputTokens;
    return {
      ...images,
      toolResults: [...research.toolResults, ...curation.toolResults],
      inputTokens: inputTokens || undefined,
      outputTokens: outputTokens || undefined,
      obsidianWorkingNotePath: curation.workingNotePath,
      obsidianConversationFolder: curation.conversationFolder,
      obsidianClarification: curation.clarification,
    };
  }
}
