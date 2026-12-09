import type { KnowledgeResult } from '@triplef/agent/schemas';
import type { EncyclopediaSearchToolResult } from '@triplef/agent/tools';

/** Validate and map one structured encyclopedia-search envelope. */
export function mapKnowledgeSearchResult(
  result: unknown,
): KnowledgeResult['passages'] {
  const search = result as EncyclopediaSearchToolResult;

  if (!Array.isArray(search.hits))
    throw new Error('Knowledge search returned an invalid structured result');

  return search.hits.map((hit) => ({
    url: hit.url,
    ...(hit.title ? { title: hit.title } : {}),
    domain: hit.domain,
    content: hit.content,
    score: hit.score,
    chunkIndex: hit.chunkIndex,
    chunkCount: hit.chunkCount,
  }));
}
