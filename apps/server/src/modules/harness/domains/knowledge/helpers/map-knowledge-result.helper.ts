import type { KnowledgeResult } from '@triplef/agent/schemas';
import type { ToolResult } from '@triplef/ai-sdk';

import { mapKnowledgeReadResult } from './map-knowledge-read-result.helper.js';
import { mapKnowledgeSearchResult } from './map-knowledge-search-result.helper.js';

/** Map structured encyclopedia envelopes without reparsing model-facing prose. */
export function mapKnowledgeResult(
  toolResults: readonly ToolResult[],
): KnowledgeResult {
  const passages: KnowledgeResult['passages'] = [];
  const documents: KnowledgeResult['documents'] = [];

  for (const toolResult of toolResults) {
    if (toolResult.toolName === 'encyclopedia-search')
      passages.push(...mapKnowledgeSearchResult(toolResult.result));

    if (toolResult.toolName === 'encyclopedia-read')
      documents.push(...mapKnowledgeReadResult(toolResult.result));
  }

  return {
    passages: passages.slice(0, 64),
    documents: documents.slice(0, 16),
  };
}
