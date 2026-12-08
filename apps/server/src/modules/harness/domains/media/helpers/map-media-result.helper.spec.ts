import { describe, expect, it } from 'vitest';

import { mapMediaResult } from './map-media-result.helper.js';

describe('mapMediaResult', () => {
  it('maps image and video candidates without provider-specific fields', () => {
    expect(
      mapMediaResult([
        {
          toolName: 'serperImageSearch',
          result: {
            results: [
              {
                imageUrl: 'https://example.com/image.png',
                title: 'Image',
                width: 640,
                height: 480,
                domain: 'example.com',
              },
            ],
          },
        },
        {
          toolName: 'youtubeVideoSearch',
          result: {
            results: [
              {
                videoUrl: 'https://www.youtube.com/watch?v=abc123xyz89',
                title: 'Video',
                channel: 'Channel',
                date: '2026-04-01',
                views: 10,
              },
            ],
          },
        },
      ]),
    ).toEqual({
      images: [
        {
          imageUrl: 'https://example.com/image.png',
          title: 'Image',
          width: 640,
          height: 480,
          source: 'example.com',
        },
      ],
      videos: [
        {
          videoUrl: 'https://www.youtube.com/watch?v=abc123xyz89',
          title: 'Video',
          channel: 'Channel',
          publishedAt: '2026-04-01',
          views: 10,
        },
      ],
    });
  });
});
