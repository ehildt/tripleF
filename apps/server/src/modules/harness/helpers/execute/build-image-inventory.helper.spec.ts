import { describe, expect, it } from 'vitest';

import { buildImageInventory } from './build-image-inventory.helper.js';

describe('buildImageInventory', () => {
  it('returns no image section without buffers', () => {
    expect(buildImageInventory([], [])).toBe('');
  });

  it('lists attached filenames and hashes', () => {
    expect(
      buildImageInventory(
        [Buffer.from('image')],
        [{ name: 'image.png', type: 'image/png', hash: 'hash-1', size: 5 }],
      ),
    ).toBe('Image attachment(s): 1. image.png (hash: hash-1)');
  });
});
