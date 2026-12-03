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
  it('hides loading, absent, disabled, and incomplete integrations', () => {
    expect(resolve({ loaded: false })).toBe('hidden');
    expect(resolve({ config: null })).toBe('hidden');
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
    expect(resolve({ config: { ...ready, enabled: false } })).toBe('hidden');
    expect(resolve({ config: { ...ready, apiKey: undefined } })).toBe('hidden');
  });

  it('hides missing and unhealthy status without erasing the saved preference', () => {
    expect(resolve({ status: null })).toBe('hidden');
    expect(
      resolve({
        autoSave: true,
        status: { ...status, state: 'unreachable' },
      }),
    ).toBe('hidden');
  });

  it('uses grey for explicit requests and green for autonomous curation', () => {
    expect(resolve()).toBe('grey');
    expect(resolve({ autoSave: true })).toBe('green');
  });
});
