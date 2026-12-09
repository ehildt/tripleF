import { describe, expect, it, vi } from 'vitest';

import { ProviderOverridesService } from '../../../provider-overrides/services/provider-overrides.service.js';

import type { ObsidianCurationService } from './obsidian-curation.service.js';
import { ObsidianToolProvider } from './obsidian-tool.provider.js';
import { ObsidianWorkerService } from './obsidian-worker.service.js';

function createWorker(config: unknown): ObsidianWorkerService {
  const overrides = {
    getConfig: vi.fn(() => config),
  } as unknown as ProviderOverridesService;
  return new ObsidianWorkerService(
    new ObsidianToolProvider(overrides),
    {} as ObsidianCurationService,
  );
}

describe('ObsidianWorkerService availability', () => {
  it('allows explicit classifier requests while gating subscriptions on auto-save', () => {
    const service = createWorker({
      obsidian: {
        enabled: true,
        baseUrl: 'http://obsidian.local',
        apiKey: 'secret',
      },
    });

    expect(
      service.resolveAvailability({ filters: { obsidianAutoSave: false } }),
    ).toMatchObject({ enabled: true, subscriptionEnabled: false });
    expect(
      service.resolveAvailability({ filters: { obsidianAutoSave: true } }),
    ).toMatchObject({ enabled: true, subscriptionEnabled: true });
  });

  it('disables both activation channels without complete opt-in credentials', () => {
    const service = createWorker({
      obsidian: { enabled: true, baseUrl: 'http://obsidian.local' },
    });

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
