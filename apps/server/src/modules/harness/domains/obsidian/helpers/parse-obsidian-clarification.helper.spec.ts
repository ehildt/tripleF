import { describe, expect, it } from 'vitest';

import { parseObsidianClarification } from './parse-obsidian-clarification.helper.js';

describe('parseObsidianClarification', () => {
  it('accepts only a no-tool clarification protocol', () => {
    expect(parseObsidianClarification('NO_ACTION', 0)).toBeUndefined();
    expect(parseObsidianClarification('CLARIFY: Which note?', 0)).toBe(
      'Which note?',
    );
    expect(
      parseObsidianClarification('CLARIFY: Which note?', 1),
    ).toBeUndefined();
    expect(parseObsidianClarification('Saved successfully', 0)).toBeUndefined();
  });
});
