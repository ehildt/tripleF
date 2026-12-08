import { Injectable } from '@nestjs/common';
import type {
  IntentResult,
  ToolName,
  VariantName,
} from '@triplef/agent/schemas';
import type { ToolResult } from '@triplef/ai-sdk';
import { CoreLoggerService } from '@triplef/core-logger';

import { OBSIDIAN_WRITE_TOOL_NAMES } from '../../constants/obsidian-curation.constant.js';
import { buildExecuteMessages } from '../../helpers/execute/build-execute-messages.helper.js';
import { shouldDeferObsidianOpen } from '../../helpers/execute/should-defer-obsidian-open.helper.js';
import { wrapToolsWithChartStreaming } from '../../helpers/execute/wrap-tools-with-chart-streaming.helper.js';
import { wrapToolsWithExecutionEvents } from '../../helpers/execute/wrap-tools-with-execution-events.helper.js';
import { wrapToolsWithSearchRecency } from '../../helpers/execute/wrap-tools-with-search-recency.helper.js';
import { MandatoryToolCompletionService } from '../execution/mandatory-tool-completion.service.js';
import {
  CHAINED_TOOL_NAMES,
  TOOL_CHAIN_MAX_STEPS,
  VARIANT_REQUEST_TOOL_NAMES,
} from '../research/research-execution.constant.js';
import type {
  ResearchExecutionParams,
  ResearchExecutionResult,
} from '../research/research-execution.service.types.js';
import { ToolModelService } from '../tools/tool-model.service.js';
import { ToolSelectionService } from '../tools/tool-selection.service.js';

import { SearchResultAutoFetchService } from './search-result-auto-fetch.service.js';

/** Result shape returned by image-variant request tools. */
interface VariantRequestResult {
  /** Requested variant identifier, matched against enabled variants. */
  variant?: unknown;
}

/** Executes the research wave while withholding Obsidian writes for curation. */
@Injectable()
export class ResearchExecutionService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly toolSelectionService: ToolSelectionService,
    private readonly toolModel: ToolModelService,
    private readonly mandatoryToolCompletion: MandatoryToolCompletionService,
    private readonly searchResultAutoFetch: SearchResultAutoFetchService,
  ) {}

  /** Select and execute research tools, recover omissions, and fetch result pages. */
  async executeResearch(
    params: ResearchExecutionParams,
  ): Promise<ResearchExecutionResult> {
    const { ctx, intent, images } = params;
    const researchIntent: IntentResult = {
      ...intent,
      tools: intent.tools.filter(
        (name) =>
          !OBSIDIAN_WRITE_TOOL_NAMES.includes(name) &&
          !(
            name === 'obsidianOpenNote' && shouldDeferObsidianOpen(intent.tools)
          ),
      ),
    };
    const classifierPickedToolNames = this.resolveAllToolNames(
      researchIntent,
      images.requestedVariants,
    );
    const allToolNames = [
      ...classifierPickedToolNames,
      ...this.toolSelectionService.getAlwaysOnToolNames(),
    ];
    const maxSteps = allToolNames.some((name) => CHAINED_TOOL_NAMES.has(name))
      ? TOOL_CHAIN_MAX_STEPS
      : undefined;
    const selectedTools =
      allToolNames.length > 0
        ? this.toolSelectionService.selectToolsByName(
            allToolNames,
            undefined,
            undefined,
            images.availableVariants,
            intent.language ?? undefined,
            {
              memoryPartition:
                ctx.memoryPartition ?? ctx.sessionId ?? ctx.requestId,
              memoryCognition:
                ctx.memoryCognition ??
                ctx.memoryPartition ??
                ctx.sessionId ??
                ctx.requestId,
              sessionId: ctx.sessionId,
              conversationId: ctx.filters.conversationId,
              requestId: ctx.requestId,
            },
          )
        : {};
    const chosenTools = wrapToolsWithChartStreaming(
      wrapToolsWithSearchRecency(
        wrapToolsWithExecutionEvents(selectedTools, params.onToolEvent),
        intent.getDate !== false,
      ),
      params.onChartData,
    );

    if (Object.keys(chosenTools).length === 0) {
      return {
        toolResults: [],
        toolRequestedVariants: [],
        inputTokens: 0,
        outputTokens: 0,
      };
    }

    const { messages: executeMessages, historySelection } =
      buildExecuteMessages(
        ctx,
        images.buffers,
        images.processedMeta,
        images.availableVariants,
        researchIntent,
      );
    this.logger.info(ResearchExecutionService.name, {
      msg: 'Research history selected',
      requestId: ctx.requestId,
      step: 'execute',
      ...historySelection,
    });

    const result = await this.toolModel.generateWithTools({
      ctx,
      tools: chosenTools,
      messages: executeMessages,
      maxSteps,
      hasMandatoryTools: classifierPickedToolNames.length > 0,
      logStep: 'execute',
    });
    const toolResults = [...result.toolResults];
    let inputTokens = result.usage?.inputTokens ?? 0;
    let outputTokens = result.usage?.outputTokens ?? 0;

    if (toolResults.length === 0) {
      this.logger.warn(ResearchExecutionService.name, {
        msg: 'No tool calls produced',
        requestId: ctx.requestId,
        step: 'execute',
        model: ctx.model,
        textPreview: intent.tools.some((name) => name.startsWith('obsidian'))
          ? undefined
          : result.text.slice(0, 300),
      });
    }

    const missing = await this.mandatoryToolCompletion.completeMandatoryTools({
      ctx,
      intent: researchIntent,
      tools: chosenTools,
      existingResults: toolResults,
      executeMessages,
    });
    inputTokens += missing.inputTokens;
    outputTokens += missing.outputTokens;
    if (missing.results.length > 0) {
      toolResults.push(...missing.results);
      this.logger.info(ResearchExecutionService.name, {
        msg: 'Missing tools invoked',
        requestId: ctx.requestId,
        step: 'execute',
        tools: missing.results.map((toolResult) => toolResult.toolName),
      });
    }

    const autoFetched = await this.searchResultAutoFetch.fetchSearchResultPages(
      {
        ctx,
        intent: researchIntent,
        toolResults,
        onToolEvent: params.onToolEvent,
      },
    );
    toolResults.push(...autoFetched);

    return {
      toolResults,
      toolRequestedVariants: this.collectToolRequestedVariants(
        toolResults,
        images.availableVariants,
      ),
      inputTokens,
      outputTokens,
    };
  }

  private resolveAllToolNames(
    intent: IntentResult,
    requestedVariants: VariantName[],
  ): ToolName[] {
    const externalTools = intent.tools.filter(
      (name) => !name.startsWith('request'),
    );
    return [
      ...externalTools,
      ...requestedVariants.map(
        (variant) => VARIANT_REQUEST_TOOL_NAMES[variant],
      ),
    ];
  }

  private collectToolRequestedVariants(
    toolResults: ToolResult[],
    availableVariants: VariantName[],
  ): VariantName[] {
    const requested = new Set<VariantName>();
    for (const toolResult of toolResults) {
      if (!toolResult.toolName.startsWith('request')) continue;
      if (!toolResult.result || typeof toolResult.result !== 'object') {
        continue;
      }
      const variant = (toolResult.result as VariantRequestResult).variant;
      const available = availableVariants.find((name) => name === variant);
      if (available) requested.add(available);
    }
    return [...requested];
  }
}
