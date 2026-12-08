import type { ToolEntry } from '../../../helpers/execute/tool-entry.types.js';

/** Exclude search-like list results whose links are not fetched source content. */
function isSearchLikeTool(toolName: string): boolean {
  if (toolName.endsWith('ImageSearch') || toolName.endsWith('VideoSearch'))
    return true;
  if (toolName.endsWith('NewsSearch')) return true;
  if (toolName.endsWith('WebSearch')) return true;
  if (toolName.endsWith('ShoppingSearch') || toolName.endsWith('ReviewsSearch'))
    return true;
  if (toolName.endsWith('PlacesSearch')) return true;
  return false;
}

/** Extract non-search tool results for the sanitize step's bounded reference selection. */
export function extractReferences(toolResults: ToolEntry[]): unknown[] {
  return toolResults
    .filter((tr) => !isSearchLikeTool(tr.toolName))
    .map((tr) => tr.result);
}
