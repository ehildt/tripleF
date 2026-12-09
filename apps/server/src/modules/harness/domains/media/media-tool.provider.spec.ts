import { describe, expect, it, vi } from 'vitest';

import { BrightDataConfigAdapter } from '../../../provider-overrides/configs/bright-data-config.adapter.js';
import { SerperConfigAdapter } from '../../../provider-overrides/configs/serper-config.adapter.js';
import { YoutubeConfigAdapter } from '../../../provider-overrides/configs/youtube-config.adapter.js';
import type { ProviderOverridesService } from '../../../provider-overrides/services/provider-overrides.service.js';

import { MediaToolProvider } from './media-tool.provider.js';

function createProvider(enabled: boolean): MediaToolProvider {
  const value = enabled ? 'true' : 'false';
  const key = enabled ? 'key' : undefined;
  const config = {
    serper: SerperConfigAdapter({
      SERPER_ENABLED: value,
      SERPER_API_KEY: key,
    }),
    brightData: BrightDataConfigAdapter({
      BRIGHT_DATA_ENABLED: value,
      BRIGHT_DATA_API_KEY: key,
      BRIGHT_DATA_SERP_ZONE: enabled ? 'zone' : undefined,
    }),
    youtube: YoutubeConfigAdapter({
      YOUTUBE_ENABLED: value,
      YOUTUBE_API_KEY: key,
    }),
  };
  const overrides = {
    getConfig: vi.fn(() => config),
  } as unknown as ProviderOverridesService;
  return new MediaToolProvider(overrides);
}

describe('MediaToolProvider', () => {
  it('composes every enabled provider family without changing tool order', () => {
    const provider = createProvider(true);

    expect(Object.keys(provider.createTools())).toEqual([
      'serperImageSearch',
      'serperVideoSearch',
      'brightDataImageSearch',
      'brightDataVideoSearch',
      'youtubeVideoSearch',
    ]);
    expect(provider.getAvailableToolNames()).toEqual([
      'brightDataImageSearch',
      'brightDataVideoSearch',
      'serperImageSearch',
      'serperVideoSearch',
      'youtubeVideoSearch',
    ]);
  });

  it('constructs no tools when all providers are disabled', () => {
    const provider = createProvider(false);

    expect(provider.createTools()).toEqual({});
    expect(provider.getAvailableToolNames()).toEqual([]);
  });
});
