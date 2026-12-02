import type { ToolSet } from 'ai';

import { applySearchRecency } from './apply-search-recency.helper.js';

/** Apply the current-date policy outside event wrapping for fresh searches. */
export function wrapToolsWithSearchRecency(
  tools: ToolSet,
  enabled: boolean,
): ToolSet {
  if (!enabled) return tools;

  const wrapped: ToolSet = {};
  for (const [name, tool] of Object.entries(tools)) {
    const execute = tool.execute;
    if (!execute) {
      wrapped[name] = tool;
      continue;
    }
    wrapped[name] = {
      ...tool,
      execute: (input, options) =>
        execute(applySearchRecency(name, input), options),
    };
  }
  return wrapped;
}
