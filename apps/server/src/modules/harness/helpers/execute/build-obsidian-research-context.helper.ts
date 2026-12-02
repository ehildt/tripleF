import type { ToolResult } from '@triplef/ai-sdk';

import {
  MAX_CONTEXT_CHARS,
  MAX_RESULT_CHARS,
} from './obsidian-research-context.constant.js';

/** Bound model context without presenting a truncated note as a complete read. */
export function buildObsidianResearchContext(
  toolResults: ToolResult[],
): string {
  const sections: string[] = [];
  let total = 0;
  for (const toolResult of toolResults) {
    const serialized = JSON.stringify(toolResult.result) ?? 'null';
    const content =
      serialized.length <= MAX_RESULT_CHARS
        ? JSON.stringify(toolResult)
        : JSON.stringify({
            toolName: toolResult.toolName,
            omitted:
              'Result too large; use bounded search or a scoped note read before editing.',
          });
    if (total + content.length > MAX_CONTEXT_CHARS) {
      sections.push(
        JSON.stringify({
          omitted:
            'Further results exceeded the research context budget; use bounded tools for anything still required.',
        }),
      );
      break;
    }
    sections.push(content);
    total += content.length;
  }
  return sections.join('\n');
}
