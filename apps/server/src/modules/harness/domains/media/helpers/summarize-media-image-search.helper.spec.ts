import { summarizeMediaImageSearch } from './summarize-media-image-search.helper.js';

describe('summarizeMediaImageSearch', () => {
  it('returns an empty summary when results are absent or invalid', () => {
    expect(summarizeMediaImageSearch({})).toEqual({});
    expect(summarizeMediaImageSearch({ results: {} })).toEqual({});
  });

  it('bounds image URLs, filters empty values, and deduplicates all sources', () => {
    const summary = summarizeMediaImageSearch({
      results: [
        { imageUrl: 'https://example.com/1.jpg', source: 'A' },
        { imageUrl: '', source: 'A' },
        { imageUrl: 'https://example.com/2.jpg', source: 'B' },
        { imageUrl: 'https://example.com/3.jpg' },
        { imageUrl: 'https://example.com/4.jpg', source: 'B' },
        { imageUrl: 'https://example.com/5.jpg', source: 'C' },
        { imageUrl: 'https://example.com/6.jpg', source: 'later' },
        { imageUrl: 'https://example.com/7.jpg', source: 'later' },
      ],
    });

    expect(summary).toEqual({
      resultCount: 8,
      imageUrls: [
        'https://example.com/1.jpg',
        'https://example.com/2.jpg',
        'https://example.com/3.jpg',
        'https://example.com/4.jpg',
        'https://example.com/5.jpg',
      ],
      sources: ['A', 'B', 'C', 'later'],
    });
  });
});
