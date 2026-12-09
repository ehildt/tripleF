import type { KnowledgeResult } from '@triplef/agent/schemas';
import type { EncyclopediaReadToolResult } from '@triplef/agent/tools';

/** Validate and map one structured encyclopedia-read envelope. */
export function mapKnowledgeReadResult(
  result: unknown,
): KnowledgeResult['documents'] {
  if (!result || typeof result !== 'object' || !('document' in result))
    throw new Error('Knowledge read returned an invalid structured result');

  const { document } = result as EncyclopediaReadToolResult;
  if (!document) return [];

  return [
    {
      url: document.url,
      ...(document.title ? { title: document.title } : {}),
      domain: document.domain,
      content: document.content,
      fromChunk: document.fromChunk,
      toChunk: document.toChunk,
      hasMore: document.hasMore,
    },
  ];
}
