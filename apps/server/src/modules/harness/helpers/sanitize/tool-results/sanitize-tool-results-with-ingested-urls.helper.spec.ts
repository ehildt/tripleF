import { describe, expect, it } from 'vitest';

import { sanitizeToolResultsWithIngestedUrls } from './sanitize-tool-results-with-ingested-urls.helper.js';

describe('sanitizeToolResultsWithIngestedUrls', () => {
  it('rewrites image results and applies broken-page filtering to web results', () => {
    const sanitized = sanitizeToolResultsWithIngestedUrls(
      [
        {
          toolName: 'serperImageSearch',
          result: {
            results: [{ imageUrl: 'https://cdn.example.com/a.jpg' }],
          },
        },
        {
          toolName: 'serperWebSearch',
          result: {
            results: [
              { url: 'https://example.com/story' },
              { url: 'https://broken.example.com/story' },
            ],
          },
        },
      ],
      new Map([
        [
          'https://cdn.example.com/a.jpg',
          { imageUrl: '/api/v1/object-storage/a.jpg' },
        ],
      ]),
      new Set(),
      new Set(['https://broken.example.com/story']),
    );

    expect(sanitized[0].result).toEqual({
      results: [{ imageUrl: '/api/v1/object-storage/a.jpg' }],
    });
    expect(sanitized[1].result).toEqual({
      results: [{ url: 'https://example.com/story', imageUrl: '' }],
    });
  });

  it('returns video and non-search entries by identity', () => {
    const video = {
      toolName: 'youtubeVideoSearch',
      result: {
        results: [
          {
            videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            thumbnailUrl: 'https://cdn.example.com/broken.jpg',
          },
        ],
      },
    };
    const fetch = { toolName: 'webFetch', result: { content: '<b>text</b>' } };

    expect(
      sanitizeToolResultsWithIngestedUrls(
        [video, fetch],
        new Map(),
        new Set(['https://cdn.example.com/broken.jpg']),
      ),
    ).toEqual([video, fetch]);
    expect(sanitizeToolResultsWithIngestedUrls([video], new Map())[0]).toBe(
      video,
    );
  });
});
