import { type Tool, tool } from 'ai';

import { encyclopediaSearchSchema, type EncyclopediaSearchToolInput } from './encyclopedia-search.schema.js';
import type { EncyclopediaSearchDeps, EncyclopediaSearchToolResult } from './encyclopedia-search.tool.types.js';
import { formatEncyclopediaSearchModelOutput } from './format-encyclopedia-search-model-output.helper.js';

/**
 * Agentic `encyclopedia-search` tool: semantic search over the knowledge
 * base — verbatim passages of pages fetched and documents uploaded in
 * earlier sessions (web sources, PDFs, receipts, instruction documents).
 * The result envelope is self-describing: every passage carries its source
 * url (uploads link to the downloadable original file) plus the document
 * coordinates (`chunk N of M`) the encyclopedia-read tool deep-dives from.
 * Always offered in the execute wave when memory is enabled — the model
 * itself decides when to consult what it already knows, chained after the
 * memory probe and alongside (never instead of) live web search.
 */
export function createEncyclopediaSearchTool(
  deps: EncyclopediaSearchDeps,
): Tool<EncyclopediaSearchToolInput, EncyclopediaSearchToolResult> {
  return tool({
    description:
      'Search your knowledge base (encyclopedia): VERBATIM passages from webpages you fetched and documents the user uploaded in past sessions — each with its source url (upload urls open/download the original file) and the fetch date as the freshness signal. Consult it whenever a request might be answerable from knowledge you already have, and cite the url/title of what you use. It complements live web search, never replaces it: weigh the dates, and still search the web when recency, updates, or coverage gaps matter — fresh fetches are how this knowledge base closes its gaps and stays current. Scope options: pass a known result url to search within that one document only, or a domain to search one source. Passages may be fragments — pass a result url to the encyclopedia-read tool to pull the surrounding or full document (PDF, receipt, instructions).',
    inputSchema: encyclopediaSearchSchema,
    execute: async ({ query, topK, url, domain }: EncyclopediaSearchToolInput) => {
      const hits = await deps.search({ text: query, url, domain, limit: topK ?? 5 });
      return { hits };
    },
    toModelOutput: ({ input, output }) => ({
      type: 'text',
      value: formatEncyclopediaSearchModelOutput(output, input.url),
    }),
  });
}
