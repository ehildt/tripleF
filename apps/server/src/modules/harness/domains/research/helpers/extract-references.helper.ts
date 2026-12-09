import type { ToolEntry } from '../../../helpers/execute/tool-entry.types.js';

import { isSearchLikeToolName } from './is-search-like-tool-name.helper.js';
import { mapStructuredReferences } from './map-structured-references.helper.js';

/** Extract non-search tool results for the sanitize step's bounded reference selection. */
export function extractReferences(toolResults: ToolEntry[]): unknown[] {
  return toolResults
    .filter((result) => !isSearchLikeToolName(result.toolName))
    .flatMap((result) => mapStructuredReferences(result));
}
