import type { ToolDependencies } from '@triplef/agent/tools';
import { describe, expect, it, vi } from 'vitest';

import { BrightDataConfigAdapter } from '../../../../provider-overrides/configs/bright-data-config.adapter.js';

import { createBrightDataMediaTools } from './create-bright-data-media-tools.helper.js';

const deps: ToolDependencies = { getLiveConfig: vi.fn() };

describe('createBrightDataMediaTools', () => {
  it.each([
    {},
    { BRIGHT_DATA_ENABLED: 'true', BRIGHT_DATA_API_KEY: 'key' },
    { BRIGHT_DATA_ENABLED: 'true', BRIGHT_DATA_SERP_ZONE: 'zone' },
    { BRIGHT_DATA_API_KEY: 'key', BRIGHT_DATA_SERP_ZONE: 'zone' },
  ])('requires an enabled provider, API key, and SERP zone', (env) => {
    const config = BrightDataConfigAdapter(env);
    expect(createBrightDataMediaTools(config, deps)).toEqual({});
  });

  it('constructs enabled image and video tools in order', () => {
    const config = BrightDataConfigAdapter({
      BRIGHT_DATA_ENABLED: 'true',
      BRIGHT_DATA_API_KEY: 'key',
      BRIGHT_DATA_SERP_ZONE: 'zone',
      BRIGHT_DATA_IMAGES_ENABLED: 'true',
      BRIGHT_DATA_VIDEOS_ENABLED: 'true',
    });

    expect(Object.keys(createBrightDataMediaTools(config, deps))).toEqual([
      'brightDataImageSearch',
      'brightDataVideoSearch',
    ]);
  });

  it('omits disabled endpoints independently', () => {
    const config = BrightDataConfigAdapter({
      BRIGHT_DATA_ENABLED: 'true',
      BRIGHT_DATA_API_KEY: 'key',
      BRIGHT_DATA_SERP_ZONE: 'zone',
      BRIGHT_DATA_IMAGES_ENABLED: 'true',
      BRIGHT_DATA_VIDEOS_ENABLED: 'false',
    });

    expect(Object.keys(createBrightDataMediaTools(config, deps))).toEqual([
      'brightDataImageSearch',
    ]);
  });
});
