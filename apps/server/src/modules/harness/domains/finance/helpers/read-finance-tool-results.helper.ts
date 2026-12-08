import type { ToolEntry } from '../../../helpers/execute/tool-entry.types.js';

/** Read normalized result rows for one exact EODHD tool name. */
export function readFinanceToolResults(
  toolResults: ToolEntry[],
  toolName: string,
): Array<Record<string, unknown>> {
  return toolResults
    .filter((entry) => entry.toolName === toolName)
    .flatMap((entry) => {
      const results = (
        entry.result as { results?: Array<Record<string, unknown>> } | undefined
      )?.results;
      return Array.isArray(results) ? results : [];
    });
}
