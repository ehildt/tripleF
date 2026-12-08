import { describe, expect, it } from 'vitest';

import { PlacesResultDataDescriptor, PlacesResultSchema } from './places-result.schema.js';

describe('PlacesResultSchema', () => {
  it('accepts bounded places and reviews', () => {
    const result = {
      places: [
        {
          name: 'Place',
          address: '1 Example Street',
          website: 'https://example.com',
        },
      ],
      reviews: [{ author: 'Reviewer', text: 'Useful review', rating: 5 }],
    };

    expect(PlacesResultSchema.parse(result)).toEqual(result);
    expect(PlacesResultDataDescriptor).toMatchObject({
      dataType: 'places.result',
      schemaVersion: 1,
      schema: PlacesResultSchema,
    });
  });

  it('rejects malformed places and non-text review content', () => {
    expect(PlacesResultSchema.safeParse({ places: [{}], reviews: [] }).success).toBe(false);
    expect(
      PlacesResultSchema.safeParse({
        places: [],
        reviews: [{ author: 'Reviewer', text: Buffer.from('binary') }],
      }).success,
    ).toBe(false);
  });
});
