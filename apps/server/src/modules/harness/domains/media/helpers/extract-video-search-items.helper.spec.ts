import { describe, expect, it } from 'vitest';

import { extractVideoSearchItems } from './extract-video-search-items.helper.js';

describe('extractVideoSearchItems', () => {
  it('prefers the dedicated YouTube result when canonical IDs match', () => {
    const items = extractVideoSearchItems([
      {
        toolName: 'serperVideoSearch',
        result: {
          results: [
            {
              videoUrl: 'https://www.youtube.com/watch?v=abc123xyz89',
              title: 'Generic result',
              channel: 'Other',
            },
          ],
        },
      },
      {
        toolName: 'youtubeVideoSearch',
        result: {
          results: [
            {
              videoUrl: 'https://youtu.be/abc123xyz89',
              title: 'Dedicated result',
              channel: 'YouTube',
            },
          ],
        },
      },
    ]);

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      title: 'Dedicated result',
      channel: 'YouTube',
    });
  });
});
