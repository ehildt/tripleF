import type { InputMessage } from '@triplef/ai-sdk';

import type { SourceContextResult } from '../../../services/sanitize/source-context.service.types.js';

/** Render previously fetched content separately from previously seen search snippets. */
export function buildEncyclopediaMessages(
  passages: SourceContextResult['encyclopediaPassages'],
): InputMessage[] {
  if (!passages || passages.length === 0) return [];
  const content = passages.filter((passage) => passage.sourceType !== 'result');
  const snippets = passages.filter(
    (passage) => passage.sourceType === 'result',
  );
  const messages: InputMessage[] = [];

  if (content.length > 0) {
    messages.push({
      role: 'system',
      content: `[RELEVANT KNOWLEDGE — PREVIOUSLY FETCHED SOURCES]\nVerbatim passages from sources you fetched in earlier research, selected for this request:\n${content
        .map(
          (passage) =>
            `- ${passage.title ? `${passage.title} — ` : ''}${passage.url ?? 'no url'}\n${passage.content}`,
        )
        .join(
          '\n',
        )}\nThese are verbatim source excerpts, not your own notes. Cite their url/title when you use them; never imply you read whole pages.`,
    });
  }
  if (snippets.length > 0) {
    messages.push({
      role: 'system',
      content: `[RELEVANT KNOWLEDGE — PREVIOUSLY SEEN SOURCES]\nSearch-result snippets from sources you found in earlier research (NOT full text — fetch the page if you need more):\n${snippets
        .map(
          (passage) =>
            `- ${passage.title ? `${passage.title} — ` : ''}${passage.url ?? 'no url'}\n${passage.content}`,
        )
        .join(
          '\n',
        )}\nThese are snippets, not full pages. Cite their url/title when you use them; never imply you read whole pages.`,
    });
  }
  return messages;
}
