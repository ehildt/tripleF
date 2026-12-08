import { describe, expect, it } from 'vitest';

import { mapCommerceResult } from './map-commerce-result.helper.js';

describe('mapCommerceResult', () => {
  it('maps valid offers and rejects incomplete or invalid URLs', () => {
    expect(
      mapCommerceResult([
        {
          toolName: 'serperShoppingSearch',
          result: {
            results: [
              {
                title: 'Laptop',
                price: '€999',
                source: 'Shop',
                link: 'https://shop.example/laptop',
                delivery: 'Free',
                rating: 4.5,
                ratingCount: 12,
              },
              {
                title: 'Invalid',
                price: '€1',
                source: 'Shop',
                link: 'not-a-url',
              },
            ],
          },
        },
      ]),
    ).toEqual({
      offers: [
        {
          title: 'Laptop',
          price: '€999',
          seller: 'Shop',
          url: 'https://shop.example/laptop',
          delivery: 'Free',
          rating: 4.5,
          ratingCount: 12,
        },
      ],
    });
  });
});
