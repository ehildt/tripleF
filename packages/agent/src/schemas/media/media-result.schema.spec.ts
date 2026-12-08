import { describe, expect, it } from 'vitest';

import { MediaResultDataDescriptor, MediaResultSchema } from './media-result.schema.js';

describe('MediaResultSchema', () => {
  it('accepts bounded image and video references', () => {
    const result = {
      images: [{ imageUrl: 'https://example.com/image.png', width: 640 }],
      videos: [
        {
          videoUrl: 'https://example.com/video',
          title: 'Video',
          views: 10,
        },
      ],
    };

    expect(MediaResultSchema.parse(result)).toEqual(result);
    expect(MediaResultDataDescriptor).toMatchObject({
      dataType: 'media.result',
      schemaVersion: 1,
      schema: MediaResultSchema,
    });
  });

  it('rejects embedded bytes and invalid media references', () => {
    expect(
      MediaResultSchema.safeParse({
        images: [{ imageUrl: Buffer.from('binary') }],
        videos: [],
      }).success,
    ).toBe(false);
    expect(
      MediaResultSchema.safeParse({
        images: [{ imageUrl: 'not-a-url' }],
        videos: [],
      }).success,
    ).toBe(false);
  });
});
