import { Injectable } from '@nestjs/common';

import { wrapToolsWithChartStreaming } from '../../helpers/execute/wrap-tools-with-chart-streaming.helper.js';
import { wrapToolsWithExecutionEvents } from '../../helpers/execute/wrap-tools-with-execution-events.helper.js';
import { wrapToolsWithSearchRecency } from '../../helpers/execute/wrap-tools-with-search-recency.helper.js';
import { ToolModelService } from '../../services/tools/tool-model.service.js';

import type {
  DomainWorkerExecutionResult,
  DomainWorkerExecutorParams,
} from './domain-worker-executor.service.types.js';

/** Shared model/tool invocation; domain services retain ownership of prompts and post-processing. */
@Injectable()
export class DomainWorkerExecutorService {
  constructor(private readonly toolModel: ToolModelService) {}

  /** Run one domain-scoped model/tool loop and return raw application execution data. */
  async execute(
    params: DomainWorkerExecutorParams,
  ): Promise<DomainWorkerExecutionResult> {
    if (params.unit.domain !== params.definition.domain)
      throw new Error(
        `Execution unit ${params.unit.id} does not belong to domain ${params.definition.domain}`,
      );

    const allowedTools: ReadonlySet<string> = new Set([
      ...(params.definition.tools ?? []),
      ...(params.definition.inheritedTools ?? []),
    ]);

    for (const toolName of Object.keys(params.tools)) {
      if (!allowedTools.has(toolName))
        throw new Error(
          `Tool "${toolName}" is not declared for domain "${params.definition.domain}"`,
        );
    }

    let tools = wrapToolsWithExecutionEvents(params.tools, params.onToolEvent);
    if (params.ctx.getDate) tools = wrapToolsWithSearchRecency(tools, true);

    if (params.onChartData)
      tools = wrapToolsWithChartStreaming(tools, params.onChartData);

    const messages =
      params.messages ??
      (params.prompt === undefined
        ? undefined
        : [{ role: 'user' as const, content: params.prompt }]);

    if (!messages)
      throw new Error(
        'Domain execution requires a prompt or explicit messages',
      );

    const result = await this.toolModel.generateWithTools({
      ctx: params.ctx,
      messages,
      tools,
      maxSteps: params.definition.execution.maxSteps,
      activeTools: Object.keys(tools),
      toolCallConcurrency: params.definition.execution.toolCallConcurrency,
      hasMandatoryTools: Object.keys(tools).length > 0,
      logStep: 'execute',
    });

    params.ctx.toolResults.push(...result.toolResults);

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
