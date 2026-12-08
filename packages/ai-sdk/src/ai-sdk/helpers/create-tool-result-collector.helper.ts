import type { ToolResult } from '../types/ai-sdk-params.types.ts';

import type { ToolResultCollector } from './create-tool-result-collector.helper.types.ts';

/** Create one request-local collector and forward each captured tool result. */
export function createToolResultCollector(onToolResult?: (toolResult: ToolResult) => void): ToolResultCollector {
  const results: ToolResult[] = [];

  return {
    results,
    onStepEnd: (step) => {
      for (const toolResult of step.toolResults ?? []) {
        if (!toolResult.output) continue;
        const captured = {
          toolName: toolResult.toolName,
          result: toolResult.output,
        };
        results.push(captured);
        onToolResult?.(captured);
      }
    },
  };
}
