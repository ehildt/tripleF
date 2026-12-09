import { describe, expect, it } from 'vitest';

import { mergeImageMeta } from './merge-image-meta.helper.js';

describe('mergeImageMeta', () => {
  it('normalizes referenced images and preserves first-seen order', () => {
    const incoming = {
      name: 'new.png',
      type: 'image/png',
      hash: 'new-hash',
    };

    expect(
      mergeImageMeta({
        referenced: [
          { name: 'cloud.png', hash: 'cloud-hash', source: 'cloud' },
          { name: 'local.png', hash: 'local-hash', source: 'unexpected' },
          { name: 'duplicate.png', hash: 'cloud-hash' },
        ],
        incoming: [incoming, { ...incoming }],
      }),
    ).toEqual([
      {
        name: 'cloud.png',
        type: 'image/*',
        hash: 'cloud-hash',
        source: 'cloud',
      },
      {
        name: 'local.png',
        type: 'image/*',
        hash: 'local-hash',
        source: 'local',
      },
      incoming,
    ]);
  });

  it('keeps the normalized referenced image when incoming metadata repeats its hash', () => {
    const incoming = {
      name: 'new.png',
      type: 'image/png',
      hash: 'same-hash',
    };

    expect(
      mergeImageMeta({
        referenced: [{ name: 'old.png', hash: 'same-hash' }],
        incoming: [incoming],
      }),
    ).toEqual([
      {
        name: 'old.png',
        type: 'image/*',
        hash: 'same-hash',
        source: 'local',
      },
    ]);
  });
});
