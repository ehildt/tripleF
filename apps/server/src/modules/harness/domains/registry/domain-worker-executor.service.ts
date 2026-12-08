import { Injectable } from '@nestjs/common';

import { wrapToolsWithChartStreaming } from '../../helpers/execute/wrap-tools-with-chart-streaming.helper.js';
import { wrapToolsWithExecutionEvents } from '../../helpers/execute/wrap-tools-with-execution-events.helper.js';
import { wrapToolsWithSearchRecency } from '../../helpers/execute/wrap-tools-with-search-recency.helper.js';
import { ToolModelService } from '../../services/tools/tool-model.service.js';
import { ToolSelectionService } from '../../services/tools/tool-selection.service.js';

import type {
  DomainWorkerExecutionResult,
  DomainWorkerExecutorParams,
} from './domain-worker-executor.service.types.js';

/** Shared model/tool invocation; domain services retain ownership of prompts and post-processing. */
@Injectable()
export class DomainWorkerExecutorService {
  constructor(
    private readonly toolSelection: ToolSelectionService,
    private readonly toolModel: ToolModelService,
  ) {}

  /** Run one domain-scoped model/tool loop and return raw application execution data. */
  async execute(
    params: DomainWorkerExecutorParams,
  ): Promise<DomainWorkerExecutionResult> {
    const intent = params.ctx.outputs.intent;
    if (!intent) {
      throw new Error('Domain execution requires an interpreted intent');
    }
    if (params.unit.domain !== params.definition.domain) {
      throw new Error(
        `Execution unit ${params.unit.id} does not belong to domain ${params.definition.domain}`,
      );
    }

    const selectedTools = this.toolSelection.selectDomainTools({
      definition: params.definition,
      enabledToolNames: params.enabledToolNames,
      defaultLang: intent.language ?? undefined,
      memoryScope: {
        memoryPartition:
          params.ctx.memoryPartition ??
          params.ctx.sessionId ??
          params.ctx.requestId,
        memoryCognition:
          params.ctx.memoryCognition ??
          params.ctx.memoryPartition ??
          params.ctx.sessionId ??
          params.ctx.requestId,
        sessionId: params.ctx.sessionId,
        conversationId: params.ctx.filters.conversationId,
        requestId: params.ctx.requestId,
      },
    });
    let tools = wrapToolsWithExecutionEvents(selectedTools, params.onToolEvent);
    if (intent.getDate !== false) {
      tools = wrapToolsWithSearchRecency(tools, true);
    }
    if (params.onChartData) {
      tools = wrapToolsWithChartStreaming(tools, params.onChartData);
    }

    const result = await this.toolModel.generateWithTools({
      ctx: params.ctx,
      messages: [{ role: 'user', content: params.prompt }],
      tools,
      maxSteps: params.definition.execution.maxSteps,
      activeTools: Object.keys(tools),
      toolCallConcurrency: params.definition.execution.toolCallConcurrency,
      hasMandatoryTools: true,
      logStep: 'execute',
    });

    return {
      text: result.text,
      toolResults: result.toolResults,
      usage: {
        inputTokens: result.usage?.inputTokens,
        outputTokens: result.usage?.outputTokens,
      },
    };
  }
}
