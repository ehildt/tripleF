import { describe, expect, it, vi } from 'vitest';

import type { ProviderOverridesService } from '../../../provider-overrides/services/provider-overrides.service.js';
import type { KnowledgeToolProvider } from '../knowledge/knowledge-tool.provider.js';
import type { MemoryToolProvider } from '../memory/memory-tool.provider.js';

import { ResearchToolProvider } from './research-tool.provider.js';

function createProvider(serperEnabled: boolean): ResearchToolProvider {
  const overrides = {
    getConfig: vi.fn(() => ({
      serper: {
        enabled: serperEnabled,
        apiKey: serperEnabled ? 'key' : undefined,
        web: { enabled: serperEnabled },
        news: { enabled: false },
        scrape: { enabled: false },
      },
      brightData: {
        enabled: false,
        apiKey: undefined,
        serpZone: undefined,
        web: { enabled: false },
        news: { enabled: false },
        scrape: { enabled: false },
      },
    })),
  } as unknown as ProviderOverridesService;
  const memory = {
    createReadOnlyTools: vi.fn(() => ({ 'memory-partition-recall': {} })),
  } as unknown as MemoryToolProvider;
  const knowledge = {
    createTools: vi.fn(() => ({
      'encyclopedia-search': {},
      'encyclopedia-read': {},
    })),
  } as unknown as KnowledgeToolProvider;
  return new ResearchToolProvider(overrides, memory, knowledge);
}

describe('ResearchToolProvider', () => {
  it('constructs owned search and only explicitly declared inherited tools', () => {
    const provider = createProvider(true);

    expect(Object.keys(provider.createTools())).toEqual([
      'serperWebSearch',
      'webFetch',
      'memory-partition-recall',
      'encyclopedia-search',
      'encyclopedia-read',
    ]);
    expect(provider.getAvailableToolNames()).toEqual([
      'serperWebSearch',
      'webFetch',
      'memory-partition-recall',
      'encyclopedia-search',
      'encyclopedia-read',
    ]);
  });

  it('never turns inherited tools into an owned provider or exposes foreign tools', () => {
    const provider = createProvider(false);
    const tools = provider.createTools();

    expect(tools.serperWebSearch).toBeUndefined();
    expect(tools.obsidianDeleteNote).toBeUndefined();
    expect(Object.keys(tools)).toEqual([
      'webFetch',
      'memory-partition-recall',
      'encyclopedia-search',
      'encyclopedia-read',
    ]);
  });
});
