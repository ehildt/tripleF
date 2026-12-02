import { describe, expect, it } from 'vitest';

import { resolveObsidianControlState } from './resolve-obsidian-control-state.helper';
import type { ResolveObsidianControlStateParams } from './resolve-obsidian-control-state.helper.types';

const ready = {
  enabled: true,
  baseUrl: 'https://obsidian.lan:27124',
  apiKey: 'abcd********wxyz',
  vaultFolder: 'tripleF',
  requestTimeoutMs: 5000,
};
const status = { state: 'ready', checkedAt: '2026-01-01T00:00:00Z' } as const;

function resolve(overrides: Partial<ResolveObsidianControlStateParams> = {}) {
  return resolveObsidianControlState({
    config: ready,
    status,
    loaded: true,
    autoSave: false,
    ...overrides,
  });
}

describe('resolveObsidianControlState', () => {
  it('hides an absent integration and greys disabled/incomplete ones', () => {
    expect(
      resolve({
        config: {
          ...ready,
          enabled: false,
          baseUrl: '',
          apiKey: undefined,
        },
      }),
    ).toBe('hidden');
    expect(resolve({ config: { ...ready, enabled: false } })).toBe('grey');
    expect(resolve({ config: { ...ready, apiKey: undefined } })).toBe('grey');
  });

  it('uses yellow/green for permission and red for health without erasing it', () => {
    expect(resolve()).toBe('yellow');
    expect(resolve({ autoSave: true })).toBe('green');
    expect(
      resolve({
        autoSave: true,
        status: { ...status, state: 'unreachable' },
      }),
    ).toBe('red');
  });
});
