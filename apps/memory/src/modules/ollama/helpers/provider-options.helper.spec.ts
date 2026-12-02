import { describe, expect, it } from 'vitest';

import { buildProviderOptions } from './provider-options.helper.js';

describe('buildProviderOptions', () => {
  it('returns no provider options when no supported settings are supplied', () => {
    expect(buildProviderOptions()).toEqual({});
    expect(buildProviderOptions({})).toEqual({});
  });

  it('preserves an explicitly disabled thinking mode', () => {
    expect(buildProviderOptions({ think: false })).toEqual({
      ollama: { think: false },
    });
  });

  it.each([true, 'low', 'medium', 'high'] as const)(
    'maps thinking mode %s to the supported boolean',
    (think) => {
      expect(buildProviderOptions({ think })).toEqual({
        ollama: { think: true },
      });
    },
  );

  it('maps numCtx and omits unsupported keepAlive', () => {
    expect(buildProviderOptions({ numCtx: 4096, keepAlive: '5m' })).toEqual({
      ollama: { options: { num_ctx: 4096 } },
    });
  });
});
