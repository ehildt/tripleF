import type { ToolDependencies } from '@triplef/agent/tools';
import { describe, expect, it, vi } from 'vitest';

import { YoutubeConfigAdapter } from '../../../../provider-overrides/configs/youtube-config.adapter.js';

import { createYoutubeMediaTools } from './create-youtube-media-tools.helper.js';

const deps: ToolDependencies = { getLiveConfig: vi.fn() };

describe('createYoutubeMediaTools', () => {
  it.each([
    {},
    { YOUTUBE_ENABLED: 'true' },
    { YOUTUBE_API_KEY: 'key' },
    {
      YOUTUBE_ENABLED: 'true',
      YOUTUBE_API_KEY: 'key',
      YOUTUBE_VIDEOS_ENABLED: 'false',
    },
  ])('requires an enabled provider, API key, and video endpoint', (env) => {
    const config = YoutubeConfigAdapter(env);
    expect(createYoutubeMediaTools(config, deps)).toEqual({});
  });

  it('constructs the enabled YouTube video tool', () => {
    const config = YoutubeConfigAdapter({
      YOUTUBE_ENABLED: 'true',
      YOUTUBE_API_KEY: 'key',
      YOUTUBE_VIDEOS_ENABLED: 'true',
    });

    expect(Object.keys(createYoutubeMediaTools(config, deps))).toEqual([
      'youtubeVideoSearch',
    ]);
  });
});
