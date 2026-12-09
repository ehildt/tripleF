import type { EncyclopediaSearchToolResult } from '@triplef/agent/tools';

import type { ToolEntry } from '../../../helpers/execute/tool-entry.types.js';

/** Project encyclopedia search hits into source-selector records. */
export function mapKnowledgeSearchReferences(result: ToolEntry): unknown[] {
  const search = result.result as EncyclopediaSearchToolResult;
  if (!Array.isArray(search.hits)) return [];
  return search.hits.map((hit) => ({
    url: hit.url,
    title: hit.title,
    domain: hit.domain,
    content: hit.content,
    score: hit.score,
    chunkIndex: hit.chunkIndex,
    chunkCount: hit.chunkCount,
    sourceType: hit.sourceType,
    fetchedAt: hit.fetchedAt,
  }));
}
