import { describe, expect, it, vi } from 'vitest';

import { ProviderOverridesService } from '../../../provider-overrides/services/provider-overrides.service.js';

import { ObsidianDomainService } from './obsidian-domain.service.js';

describe('ObsidianDomainService', () => {
  it('allows explicit classifier requests while gating subscriptions on auto-save', () => {
    const service = new ObsidianDomainService({
      getConfig: vi.fn(() => ({
        obsidian: {
          enabled: true,
          baseUrl: 'http://obsidian.local',
          apiKey: 'secret',
        },
      })),
    } as unknown as ProviderOverridesService);

    expect(
      service.resolveAvailability({ filters: { obsidianAutoSave: false } }),
    ).toMatchObject({ enabled: true, subscriptionEnabled: false });
    expect(
      service.resolveAvailability({ filters: { obsidianAutoSave: true } }),
    ).toMatchObject({ enabled: true, subscriptionEnabled: true });
  });

  it('disables both activation channels without complete opt-in credentials', () => {
    const service = new ObsidianDomainService({
      getConfig: vi.fn(() => ({
        obsidian: { enabled: true, baseUrl: 'http://obsidian.local' },
      })),
    } as unknown as ProviderOverridesService);

    expect(
      service.resolveAvailability({ filters: { obsidianAutoSave: true } }),
    ).toMatchObject({
      enabled: false,
      subscriptionEnabled: false,
      toolNames: [],
      reason: 'missing-credentials',
    });
  });
});
