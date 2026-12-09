import type { EncyclopediaReadToolResult } from './encyclopedia-read.tool.types.js';

/** Render a structured document window as the existing model-facing knowledge text. */
export function formatEncyclopediaReadModelOutput(result: EncyclopediaReadToolResult): string {
  const document = result.document;
  if (!document)
    return 'No document found in the knowledge base for this url — pass the exact url of an encyclopedia-search result.';

  const footer = document.hasMore
    ? `More of this document follows — call encyclopedia-read again with startChunk=${document.toChunk + 1} to continue.`
    : `End of document (${document.totalChunks} chunks total).`;

  const title = document.title ? ` "${document.title}"` : '';
  return `YOUR KNOWLEDGE BASE — DOCUMENT${title} — ${document.url}\nVerbatim content, chunks ${document.fromChunk + 1}–${document.toChunk + 1} of ${document.totalChunks} (cite this url when you use it; upload urls open/download the original file):\n${document.content}\n\n${footer}`;
}
