import { describe, expect, it } from 'vitest';

import { buildImageUserContent } from './build-image-user-content.helper.js';

describe('buildImageUserContent', () => {
  it('combines the latest text with singular and plural attachment markers', () => {
    expect(
      buildImageUserContent([
        { role: 'user', content: 'Earlier' },
        { role: 'user', content: 'Latest', images: [Buffer.from('image')] },
      ]),
    ).toBe('Latest  [1 image attached]');
    expect(
      buildImageUserContent([
        {
          role: 'user',
          content: 'Two images',
          images: [Buffer.from('one'), Buffer.from('two')],
        },
      ]),
    ).toBe('Two images  [2 images attached]');
  });

  it('returns the latest text without an attachment marker', () => {
    expect(
      buildImageUserContent([{ role: 'user', content: 'Text only' }]),
    ).toBe('Text only');
  });
});
