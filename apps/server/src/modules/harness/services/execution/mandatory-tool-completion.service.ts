import { Injectable } from '@nestjs/common';
import { buildMissingToolsPrompt } from '@triplef/agent/prompts';
import type { ToolResult } from '@triplef/ai-sdk';
import { CoreLoggerService } from '@triplef/core-logger';
import type { ToolSet } from 'ai';

import { buildEodhdFallbackInput } from '../../helpers/execute/build-eodhd-fallback-input.helper.js';
import { extractEodhdTickerFromResults } from '../../helpers/execute/extract-eodhd-ticker.helper.js';
import { isEodhdDataTool } from '../../helpers/execute/is-eodhd-data-tool.helper.js';
import type { HarnessContext } from '../context/harness-context.types.js';
import type {
  CompleteMandatoryToolsParams,
  MandatoryToolCompletionResult,
} from '../execution/mandatory-tool-completion.service.types.js';
import { ToolModelService } from '../tools/tool-model.service.js';

/** Recovers mandatory tools omitted by the primary research model call. */
@Injectable()
export class MandatoryToolCompletionService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly toolModel: ToolModelService,
  ) {}

  /** Ask once for model-authored inputs, then use only deterministic EODHD inputs. */
  async completeMandatoryTools(
    params: CompleteMandatoryToolsParams,
  ): Promise<MandatoryToolCompletionResult> {
    const invoked = new Set(
      params.existingResults.map((result) => result.toolName),
    );
    const missing = params.intent.tools.filter(
      (name) => !name.startsWith('request') && !invoked.has(name),
    );
    if (missing.length === 0) {
      return { results: [], inputTokens: 0, outputTokens: 0 };
    }

    const completion = await this.completeWithModel(params, missing);
    const results = [...completion.results];
    const stillMissing = missing.filter(
      (name) => !results.some((result) => result.toolName === name),
    );
    const eodhdResults = await this.invokeEodhdFallbacks(
      params.tools,
      params.ctx,
      [...params.existingResults, ...results],
      stillMissing,
    );
    results.push(...eodhdResults);

    const dropped = stillMissing.filter(
      (name) => !results.some((result) => result.toolName === name),
    );
    if (dropped.length > 0) {
      this.logger.warn(MandatoryToolCompletionService.name, {
        msg: 'Skipped missing tools',
        requestId: params.ctx.requestId,
        step: 'execute',
        tools: dropped,
      });
    }

    return {
      results,
      inputTokens: completion.inputTokens,
      outputTokens: completion.outputTokens,
    };
  }

  private async completeWithModel(
    params: CompleteMandatoryToolsParams,
    missing: CompleteMandatoryToolsParams['intent']['tools'],
  ): Promise<MandatoryToolCompletionResult> {
    const missingTools: ToolSet = {};
    for (const name of missing) {
      const tool = params.tools[name];
      if (tool) missingTools[name] = tool;
    }
    if (Object.keys(missingTools).length === 0) {
      return { results: [], inputTokens: 0, outputTokens: 0 };
    }

    try {
      const completion = await this.toolModel.generateWithTools({
        ctx: params.ctx,
        messages: [
          ...params.executeMessages,
          { role: 'system', content: buildMissingToolsPrompt(missing) },
        ],
        tools: missingTools,
        hasMandatoryTools: true,
        logStep: 'execute',
      });
      return {
        results: completion.toolResults,
        inputTokens: completion.usage?.inputTokens ?? 0,
        outputTokens: completion.usage?.outputTokens ?? 0,
      };
    } catch (error) {
      this.logger.warn(MandatoryToolCompletionService.name, {
        msg: 'Missing-tools completion failed',
        requestId: params.ctx.requestId,
        step: 'execute',
        err: error instanceof Error ? error : new Error(String(error)),
      });
      return { results: [], inputTokens: 0, outputTokens: 0 };
    }
  }

  private async invokeEodhdFallbacks(
    tools: ToolSet,
    ctx: HarnessContext,
    existingResults: ToolResult[],
    stillMissing: CompleteMandatoryToolsParams['intent']['tools'],
  ): Promise<ToolResult[]> {
    const dataTools = stillMissing.filter(isEodhdDataTool);
    if (dataTools.length === 0) return [];

    const ticker = extractEodhdTickerFromResults(existingResults);
    if (!ticker) return [];

    const invocations: ToolResult[] = [];
    for (const toolName of dataTools) {
      const execute = tools[toolName]?.execute;
      const input = buildEodhdFallbackInput(toolName, ticker);
      if (!execute || input === undefined) continue;
      try {
        const result = await execute(input, {
          toolCallId: `missing-${ctx.requestId}-${toolName}`,
          messages: [],
          abortSignal: ctx.abortSignal,
          context: undefined,
        });
        invocations.push({ toolName, result });
      } catch (error) {
        this.logger.warn(MandatoryToolCompletionService.name, {
          msg: 'Missing tool invocation failed',
          requestId: ctx.requestId,
          step: 'execute',
          toolName,
          err: error instanceof Error ? error : new Error(String(error)),
        });
      }
    }
    return invocations;
  }
}
