import { describe, expect, it } from 'vitest';

import { sanitizeToolResult } from './sanitize-tool-result.helper.js';

describe('sanitizeToolResult', () => {
  it('filters broken images and rewrites trusted images without mutating input', () => {
    const original = {
      results: [
        { imageUrl: 'https://cdn.example.com/a.jpg', title: 'Original' },
        { imageUrl: 'https://cdn.example.com/broken.jpg' },
        { imageUrl: 'not-a-url' },
      ],
    };

    const sanitized = sanitizeToolResult('serperImageSearch', original, {
      brokenImageUrls: new Set(['https://cdn.example.com/broken.jpg']),
      ingestedByUrl: new Map([
        [
          'https://cdn.example.com/a.jpg',
          {
            imageUrl: '/api/v1/object-storage/a.jpg',
            title: 'Stored',
            width: 800,
            height: 600,
          },
        ],
      ]),
    }) as { results: Array<Record<string, unknown>> };

    expect(sanitized.results).toEqual([
      {
        imageUrl: '/api/v1/object-storage/a.jpg',
        title: 'Stored',
        width: 800,
        height: 600,
      },
    ]);
    expect(original.results[0]).toEqual({
      imageUrl: 'https://cdn.example.com/a.jpg',
      title: 'Original',
    });
  });

  it('keeps embeddable videos and blanks broken thumbnails', () => {
    const sanitized = sanitizeToolResult(
      'youtubeVideoSearch',
      {
        results: [
          {
            videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            thumbnailUrl: 'https://cdn.example.com/broken.jpg',
          },
          { videoUrl: 'https://example.com/not-embeddable' },
        ],
      },
      { brokenImageUrls: new Set(['https://cdn.example.com/broken.jpg']) },
    ) as { results: Array<Record<string, unknown>> };

    expect(sanitized.results).toEqual([
      {
        videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        thumbnailUrl: '',
      },
    ]);
  });

  it('drops broken and untrusted web results', () => {
    const sanitized = sanitizeToolResult(
      'serperWebSearch',
      {
        results: [
          { url: 'https://example.com/story', title: 'Kept' },
          { url: 'https://broken.example.com/story', title: 'Broken' },
          { url: 'http://127.0.0.1/private', title: 'Private' },
        ],
      },
      { brokenPageUrls: new Set(['https://broken.example.com/story']) },
    ) as { results: Array<Record<string, unknown>> };

    expect(sanitized.results).toEqual([
      { url: 'https://example.com/story', title: 'Kept', imageUrl: '' },
    ]);
  });

  it('removes embedded assets and image references from fetched content', () => {
    const sanitized = sanitizeToolResult('webFetch', {
      title: 'Page',
      content:
        'Heading <script>alert(1)</script> ![alt](https://cdn.example.com/a.jpg) [caption](https://cdn.example.com/b.jpg) <img src="https://cdn.example.com/c.jpg"> https://cdn.example.com/d.jpg',
    }) as { title: string; content: string };

    expect(sanitized.title).toBe('Page');
    expect(sanitized.content).toBe('Heading caption');
  });

  it('returns unrelated tool results unchanged', () => {
    const result = { value: 1 };
    expect(sanitizeToolResult('customTool', result)).toBe(result);
  });
});
