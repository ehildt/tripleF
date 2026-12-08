import { describe, expect, it } from 'vitest';

import { CommerceResultDataDescriptor, CommerceResultSchema } from './commerce-result.schema.js';

describe('CommerceResultSchema', () => {
  it('accepts provider-neutral offers with display metadata', () => {
    const result = {
      offers: [
        {
          title: 'Product',
          price: '10 EUR',
          seller: 'Seller',
          url: 'https://example.com/product',
          rating: 4.5,
        },
      ],
    };

    expect(CommerceResultSchema.parse(result)).toEqual(result);
    expect(CommerceResultDataDescriptor).toMatchObject({
      dataType: 'commerce.result',
      schemaVersion: 1,
      schema: CommerceResultSchema,
    });
  });

  it('rejects incomplete offers and excess output', () => {
    expect(CommerceResultSchema.safeParse({ offers: [{ title: 'Product' }] }).success).toBe(false);
    expect(CommerceResultSchema.safeParse({ offers: Array(65).fill({}) }).success).toBe(false);
  });
});
