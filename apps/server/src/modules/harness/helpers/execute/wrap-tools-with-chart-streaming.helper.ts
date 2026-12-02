import type { ToolSet } from 'ai';

import type { ChartDataHandler } from './wrap-tools-with-chart-streaming.helper.types.js';

/** Stream chart data to the client and strip it from model-visible results. */
export function wrapToolsWithChartStreaming(
  tools: ToolSet,
  onChartData?: ChartDataHandler,
): ToolSet {
  if (!onChartData) return tools;

  const wrapped: ToolSet = {};
  for (const [name, tool] of Object.entries(tools)) {
    const execute = tool.execute;
    if (!execute) {
      wrapped[name] = tool;
      continue;
    }
    wrapped[name] = {
      ...tool,
      execute: async (input, options) => {
        const result = await execute(input, options);
        if (result && typeof result === 'object' && 'chartData' in result) {
          const { chartData, ...rest } = result as Record<string, unknown>;
          onChartData(name, chartData);
          return rest;
        }
        return result;
      },
    };
  }
  return wrapped;
}
