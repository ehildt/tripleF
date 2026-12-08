import { Injectable } from '@nestjs/common';
import type { IntentResult } from '@triplef/agent/schemas';
import { CoreLoggerService } from '@triplef/core-logger';

import { shouldDeferObsidianOpen } from '../../domains/obsidian/helpers/should-defer-obsidian-open.helper.js';
import { OBSIDIAN_WRITE_TOOL_NAMES } from '../../domains/obsidian/obsidian-curation.constant.js';
import { buildExecuteMessages } from '../../helpers/execute/build-execute-messages.helper.js';
import { collectToolRequestedVariants } from '../../helpers/execute/collect-tool-requested-variants.helper.js';
import { resolveLegacyToolNames } from '../../helpers/execute/resolve-legacy-tool-names.helper.js';
import { wrapToolsWithChartStreaming } from '../../helpers/execute/wrap-tools-with-chart-streaming.helper.js';
import { wrapToolsWithExecutionEvents } from '../../helpers/execute/wrap-tools-with-execution-events.helper.js';
import { wrapToolsWithSearchRecency } from '../../helpers/execute/wrap-tools-with-search-recency.helper.js';
import { ToolModelService } from '../tools/tool-model.service.js';
import { ToolSelectionService } from '../tools/tool-selection.service.js';

import {
  CHAINED_TOOL_NAMES,
  TOOL_CHAIN_MAX_STEPS,
} from './legacy-tool-execution.constant.js';
import type {
  LegacyToolExecutionParams,
  LegacyToolExecutionResult,
} from './legacy-tool-execution.service.types.js';
import { MandatoryToolCompletionService } from './mandatory-tool-completion.service.js';

/**
 * Temporary one-wave global execution bridge. It is not a domain worker and is
 * removed after isolated execution and typed handoffs replace it in 1D.
 */
@Injectable()
export class LegacyToolExecutionService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly toolSelectionService: ToolSelectionService,
    private readonly toolModel: ToolModelService,
    private readonly mandatoryToolCompletion: MandatoryToolCompletionService,
  ) {}

  /** Execute the existing global tool wave without Vision planning or vault curation. */
  async execute(
    params: LegacyToolExecutionParams,
  ): Promise<LegacyToolExecutionResult> {
    const { ctx, intent, images } = params;
    const toolIntent: IntentResult = {
      ...intent,
      tools: intent.tools.filter(
        (name) =>
          !OBSIDIAN_WRITE_TOOL_NAMES.includes(name) &&
          !(
            name === 'obsidianOpenNote' && shouldDeferObsidianOpen(intent.tools)
          ),
      ),
    };
    const classifierPickedToolNames = resolveLegacyToolNames(
      toolIntent,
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
        toolIntent,
      );
    this.logger.info(LegacyToolExecutionService.name, {
      msg: 'Global tool history selected',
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
      this.logger.warn(LegacyToolExecutionService.name, {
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
      intent: toolIntent,
      tools: chosenTools,
      existingResults: toolResults,
      executeMessages,
    });
    inputTokens += missing.inputTokens;
    outputTokens += missing.outputTokens;
    if (missing.results.length > 0) {
      toolResults.push(...missing.results);
      this.logger.info(LegacyToolExecutionService.name, {
        msg: 'Missing tools invoked',
        requestId: ctx.requestId,
        step: 'execute',
        tools: missing.results.map((toolResult) => toolResult.toolName),
      });
    }

    return {
      toolResults,
      toolRequestedVariants: collectToolRequestedVariants(
        toolResults,
        images.availableVariants,
      ),
      inputTokens,
      outputTokens,
    };
  }
}
