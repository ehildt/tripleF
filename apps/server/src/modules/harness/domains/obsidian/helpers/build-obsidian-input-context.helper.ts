import type { DomainResolvedInput } from '../../registry/domain-unit-context.model.js';

import {
  MAX_CONTEXT_CHARS,
  MAX_RESULT_CHARS,
} from './obsidian-research-context.constant.js';

/** Serialize validated dependency data within the existing bounded curation budget. */
export function buildObsidianInputContext(
  inputs: readonly DomainResolvedInput[],
): string {
  const sections: string[] = [];
  let total = 0;

  for (const input of inputs) {
    const serialized = JSON.stringify(input.data) ?? 'null';
    const content =
      serialized.length <= MAX_RESULT_CHARS
        ? JSON.stringify(input)
        : JSON.stringify({
            producerUnitId: input.producerUnitId,
            dataType: input.dataType,
            schemaVersion: input.schemaVersion,
            outputRef: input.outputRef,
            omitted:
              'Input too large; use bounded search or a scoped note read before editing.',
          });

    if (total + content.length > MAX_CONTEXT_CHARS) {
      sections.push(
        JSON.stringify({
          omitted:
            'Further inputs exceeded the curation context budget; use bounded tools for anything still required.',
        }),
      );
      break;
    }

    sections.push(content);
    total += content.length;
  }

  return sections.join('\n');
}
