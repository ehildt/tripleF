import type { ToolDependencies } from '@triplef/agent/tools';
import { describe, expect, it, vi } from 'vitest';

import { SerperConfigAdapter } from '../../../../provider-overrides/configs/serper-config.adapter.js';

import { createSerperMediaTools } from './create-serper-media-tools.helper.js';

const deps: ToolDependencies = { getLiveConfig: vi.fn() };

describe('createSerperMediaTools', () => {
  it.each([{}, { SERPER_ENABLED: 'true' }, { SERPER_API_KEY: 'key' }])(
    'requires an enabled provider and API key',
    (env) => {
      const config = SerperConfigAdapter(env);
      expect(createSerperMediaTools(config, deps)).toEqual({});
    },
  );

  it('constructs enabled image and video tools in order', () => {
    const config = SerperConfigAdapter({
      SERPER_ENABLED: 'true',
      SERPER_API_KEY: 'key',
      SERPER_IMAGES_ENABLED: 'true',
      SERPER_VIDEOS_ENABLED: 'true',
    });

    expect(Object.keys(createSerperMediaTools(config, deps))).toEqual([
      'serperImageSearch',
      'serperVideoSearch',
    ]);
  });

  it('omits disabled endpoints independently', () => {
    const config = SerperConfigAdapter({
      SERPER_ENABLED: 'true',
      SERPER_API_KEY: 'key',
      SERPER_IMAGES_ENABLED: 'false',
      SERPER_VIDEOS_ENABLED: 'true',
    });

    expect(Object.keys(createSerperMediaTools(config, deps))).toEqual([
      'serperVideoSearch',
    ]);
  });
});
