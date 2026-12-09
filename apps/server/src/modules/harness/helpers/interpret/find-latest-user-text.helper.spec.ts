import { describe, expect, it } from 'vitest';

import { findLatestUserText } from './find-latest-user-text.helper.js';

describe('findLatestUserText', () => {
  it('returns the latest substantive user message', () => {
    expect(
      findLatestUserText([
        { role: 'user', content: 'first' },
        { role: 'assistant', content: 'answer' },
        { role: 'user', content: 'latest' },
      ]),
    ).toBe('latest');
  });

  it('skips generated image inventories', () => {
    expect(
      findLatestUserText([
        { role: 'user', content: 'describe this' },
        { role: 'user', content: 'Image(s): image.png' },
      ]),
    ).toBe('describe this');
  });
});
