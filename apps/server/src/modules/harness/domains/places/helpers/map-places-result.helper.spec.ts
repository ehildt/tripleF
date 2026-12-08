import { describe, expect, it } from 'vitest';

import { mapPlacesResult } from './map-places-result.helper.js';

describe('mapPlacesResult', () => {
  it('maps places and reviews into provider-neutral fields', () => {
    expect(
      mapPlacesResult([
        {
          toolName: 'serperPlacesSearch',
          result: {
            results: [
              {
                title: 'Cafe',
                address: 'Main Street 1',
                phoneNumber: '+123',
                rating: 4.2,
                ratingCount: 20,
                type: 'Cafe',
                website: 'https://cafe.example/',
              },
            ],
          },
        },
        {
          toolName: 'serperBusinessReviewsSearch',
          result: {
            results: [
              {
                author: 'Reviewer',
                snippet: 'Good coffee',
                rating: 5,
                date: '2026-03-01',
                place: 'Cafe',
              },
            ],
          },
        },
      ]),
    ).toEqual({
      places: [
        {
          name: 'Cafe',
          address: 'Main Street 1',
          phoneNumber: '+123',
          rating: 4.2,
          ratingCount: 20,
          category: 'Cafe',
          website: 'https://cafe.example/',
        },
      ],
      reviews: [
        {
          author: 'Reviewer',
          text: 'Good coffee',
          rating: 5,
          publishedAt: '2026-03-01',
          place: 'Cafe',
        },
      ],
    });
  });
});
