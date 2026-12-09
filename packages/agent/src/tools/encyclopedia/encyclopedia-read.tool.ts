import { type Tool, tool } from 'ai';

import { encyclopediaReadSchema, type EncyclopediaReadToolInput } from './encyclopedia-read.schema.js';
import type { EncyclopediaReadDeps, EncyclopediaReadToolResult } from './encyclopedia-read.tool.types.js';
import { formatEncyclopediaReadModelOutput } from './format-encyclopedia-read-model-output.helper.js';

/**
 * Agentic `encyclopedia-read` tool: the document deep-dive follow-up to
 * encyclopedia-search. A search hit is a fragment of its document; this
 * tool pulls the document's stored content in original order (windowed,
 * continuation via `startChunk`) — a fetched page's full text or an
 * uploaded document's extracted text — without a live fetch. Always offered
 * alongside encyclopedia-search when memory is enabled.
 */
export function createEncyclopediaReadTool(
  deps: EncyclopediaReadDeps,
): Tool<EncyclopediaReadToolInput, EncyclopediaReadToolResult> {
  return tool({
    description:
      'Read one knowledge-base document in original order — the deep-dive follow-up to encyclopedia-search. Pass a result\u2019s exact url to pull the surrounding and remaining content of that document (a fetched page, or the extracted text of an uploaded PDF, receipt, or instruction document) without a live fetch. Use it when a knowledge-base passage looks incomplete, when the user asks for more detail or a deep dive into one stored document, or to scan the whole document section by section. Returns a verbatim window; when the footer says more content follows, call again with startChunk set to the named next index to continue reading.',
    inputSchema: encyclopediaReadSchema,
    execute: async ({ url, startChunk, maxChars }: EncyclopediaReadToolInput) => {
      const document = await deps.readDocument({ url, offset: startChunk, maxChars });
      return { document };
    },
    toModelOutput: ({ output }) => ({
      type: 'text',
      value: formatEncyclopediaReadModelOutput(output),
    }),
  });
}
