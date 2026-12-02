import type {
  ProviderEndpointConfig,
  ToolConfigSnapshot,
  ToolDependencies,
} from '@triplef/agent/tools';
import { describe, expect, it, vi } from 'vitest';

import { createEnabledTools } from './create-enabled-tools.js';

function endpoint(enabled = false): ProviderEndpointConfig {
  return { enabled, results: 5 };
}

function makeConfig(
  obsidian?: ToolConfigSnapshot['obsidian'],
): ToolConfigSnapshot {
  return {
    serper: {
      enabled: false,
      web: endpoint(),
      images: endpoint(),
      news: endpoint(),
      places: endpoint(),
      shopping: endpoint(),
      reviews: endpoint(),
      videos: endpoint(),
      scrape: { enabled: false },
    },
    brightData: {
      enabled: false,
      web: endpoint(),
      images: endpoint(),
      news: endpoint(),
      places: endpoint(),
      shopping: endpoint(),
      videos: endpoint(),
      scrape: { enabled: false },
    },
    youtube: { enabled: false, videos: endpoint() },
    eodhd: {
      enabled: false,
      search: endpoint(),
      quote: endpoint(),
      history: endpoint(),
      technical: endpoint(),
      intraday: endpoint(),
      news: endpoint(),
      fundamentals: endpoint(),
    },
    sources: { preferred: [], blocked: [], imageTaskReferenceCount: 3 },
    obsidian,
  };
}

function makeTools(config: ToolConfigSnapshot, enabledVariants?: string[]) {
  const dependencies: ToolDependencies = {
    getLiveConfig: () => config,
    logger: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
  };
  return createEnabledTools(dependencies, enabledVariants);
}

describe('createEnabledTools', () => {
  it('keeps webFetch available when every provider is disabled', () => {
    expect(Object.keys(makeTools(makeConfig()))).toEqual(['webFetch']);
  });

  it('requires a complete Obsidian connection before adding vault tools', () => {
    const incomplete = makeTools(
      makeConfig({
        enabled: true,
        baseUrl: 'https://obsidian.test',
        vaultFolder: 'tripleF',
        requestTimeoutMs: 1000,
      }),
    );
    expect(Object.keys(incomplete)).toEqual(['webFetch']);

    const complete = makeTools(
      makeConfig({
        enabled: true,
        baseUrl: 'https://obsidian.test',
        apiKey: 'test-key',
        vaultFolder: 'tripleF',
        requestTimeoutMs: 1000,
      }),
    );
    expect(Object.keys(complete)).toEqual(
      expect.arrayContaining([
        'obsidianSearchNotes',
        'obsidianReadNote',
        'obsidianCreateNote',
        'obsidianUpdateNote',
        'obsidianDeleteNote',
        'obsidianOpenNote',
      ]),
    );
  });

  it('registers enabled variants and skips unknown variants', () => {
    const tools = makeTools(makeConfig(), ['grayscale', 'unknown']);

    expect(tools.requestGrayscale).toBeDefined();
    expect(tools.requestUnknown).toBeUndefined();
  });
});
