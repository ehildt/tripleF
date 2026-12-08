import { describe, expect, it } from 'vitest';

import { dedupeImagesByUrl } from './dedupe-images-by-url.helper.js';

describe('dedupeImagesByUrl', () => {
  it('keeps the first candidate for each URL in stable order', () => {
    expect(
      dedupeImagesByUrl([
        { imageUrl: 'https://img.com/a.jpg', title: 'first' },
        { imageUrl: 'https://img.com/a.jpg', title: 'duplicate' },
        { imageUrl: 'https://img.com/b.jpg', title: 'second' },
      ]),
    ).toEqual([
      { imageUrl: 'https://img.com/a.jpg', title: 'first' },
      { imageUrl: 'https://img.com/b.jpg', title: 'second' },
    ]);
  });
});
