import type { EncyclopediaSearchToolResult } from './encyclopedia-search.tool.types.js';

/** Render structured knowledge hits as provenance-rich model-facing prose. */
export function formatEncyclopediaSearchModelOutput(result: EncyclopediaSearchToolResult, url?: string): string {
  if (result.hits.length === 0) {
    return url
      ? 'No matching knowledge found inside that document — check the url, or fall back to a live web search/fetch.'
      : 'No matching knowledge found in your knowledge base (no previously fetched page or uploaded document matched). Answer from a live web search instead — its sources also grow the knowledge base.';
  }

  const lines = result.hits.map((hit) => {
    const title = hit.title ? `"${hit.title}"` : 'Untitled';
    const fetched = hit.fetchedAt ? `, fetched ${hit.fetchedAt.slice(0, 10)}` : '';
    const position =
      hit.sourceType === 'result'
        ? 'search snippet — NOT full text (fetch the page for more)'
        : `chunk ${hit.chunkIndex + 1} of ${hit.chunkCount}`;
    return `- ${title} — ${hit.url} [${position}; relevance ${hit.score.toFixed(2)}${fetched}]\n  ${hit.content}`;
  });

  return `YOUR KNOWLEDGE BASE (encyclopedia) — verbatim passages from pages you fetched and documents the user uploaded in earlier sessions. Cite the url/title of what you use so the user can open the source (upload urls open/download the original file). Full-text chunks are fragments of their document — pass a result's exact url to the encyclopedia-read tool when you need the surrounding or full document:\n${lines.join('\n')}`;
}
