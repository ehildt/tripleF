import { describe, expect, it } from 'vitest';

import { buildEncyclopediaMessages } from './build-encyclopedia-messages.helper.js';

describe('buildEncyclopediaMessages', () => {
  it('returns no messages for absent or empty passages', () => {
    expect(buildEncyclopediaMessages(undefined)).toEqual([]);
    expect(buildEncyclopediaMessages([])).toEqual([]);
  });

  it('separates full content from snippets and retains source metadata', () => {
    const messages = buildEncyclopediaMessages([
      {
        url: 'https://example.com/full',
        title: 'Full',
        content: 'Full body',
        sourceType: 'content',
      },
      {
        url: 'https://example.com/result',
        title: 'Result',
        content: 'Snippet body',
        sourceType: 'result',
      },
    ]);

    expect(messages).toHaveLength(2);
    expect(String(messages[0].content)).toContain(
      'Full — https://example.com/full',
    );
    expect(String(messages[1].content)).toContain(
      'Result — https://example.com/result',
    );
  });
});
