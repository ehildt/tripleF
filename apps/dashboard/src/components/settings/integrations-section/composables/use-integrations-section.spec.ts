import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Ref } from 'vue';
import { ref } from 'vue';

import type {
  EndpointConfig,
  ProviderOverridesSnapshot,
  SerperConfig,
  YouTubeConfig,
} from '../../settings-config.model';
import { useIntegrationsSection } from './use-integrations-section';

let config: Ref<ProviderOverridesSnapshot | null>;
let toggleProviderEnabled: ReturnType<typeof vi.fn>;

vi.mock('../../composables/use-settings-config', () => ({
  useSettingsConfig: () => ({
    config,
    toggleProviderEnabled,
  }),
}));

vi.mock('@/components/chat/composables/use-obsidian-availability', () => ({
  useObsidianAvailability: () => ({ refresh: vi.fn() }),
}));

const OFF: EndpointConfig = { enabled: false, results: 0 };

function makeSnapshot(
  overrides: Partial<{
    serper: Partial<SerperConfig>;
    youtube: Partial<YouTubeConfig>;
  }> = {},
): ProviderOverridesSnapshot {
  return {
    serper: {
      enabled: true,
      web: OFF,
      images: OFF,
      news: OFF,
      places: OFF,
      shopping: OFF,
      reviews: OFF,
      videos: OFF,
      scrape: { enabled: false },
      ...overrides.serper,
    },
    brightData: {
      enabled: false,
      web: OFF,
      images: OFF,
      news: OFF,
      places: OFF,
      shopping: OFF,
      videos: OFF,
      scrape: { enabled: false },
    },
    youtube: { enabled: false, videos: OFF, ...overrides.youtube },
    sources: { preferred: [], blocked: [], imageTaskReferenceCount: 4 },
    ollama: { host: 'https://ollama.local' },
    obsidian: {
      enabled: false,
      baseUrl: '',
      vaultFolder: 'tripleF',
      requestTimeoutMs: 5000,
    },
    eodhd: {
      enabled: true,
      search: OFF,
      quote: OFF,
      history: OFF,
      technical: OFF,
      intraday: OFF,
      news: OFF,
      fundamentals: OFF,
    },
  };
}

describe('useIntegrationsSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    config = ref(makeSnapshot());
    toggleProviderEnabled = vi.fn();
  });

  it('builds a tile per registered integration with translated labels', () => {
    const { tiles } = useIntegrationsSection();

    expect(tiles.value).toHaveLength(6);
    const serper = tiles.value.find((tile) => tile.meta.id === 'serper');
    expect(serper?.name).toBe('Serper');
    expect(serper?.isEnabled).toBe(true);
    expect(serper?.isConfigured).toBe(false);
    expect(serper?.stateTone).toBe('ok');
    expect(serper?.openLabel).toBe('Open Serper configuration');
    const obsidian = tiles.value.find((tile) => tile.meta.id === 'obsidian');
    expect(obsidian?.name).toBe('Obsidian');
    expect(obsidian?.isEnabled).toBe(false);
    expect(obsidian?.isConfigured).toBe(false);
    expect(obsidian?.stateTone).toBe('error');
  });

  it('opens the drawer for an integration and closes it again', () => {
    const {
      isDrawerOpen,
      drawerIntegration,
      drawerTitle,
      handleOpenIntegration,
      closeIntegration,
      onDrawerClosed,
    } = useIntegrationsSection();

    handleOpenIntegration('serper');
    expect(isDrawerOpen.value).toBe(true);
    expect(drawerIntegration.value).toBe('serper');
    expect(drawerTitle.value).toBe('Serper');

    closeIntegration();
    expect(isDrawerOpen.value).toBe(false);
    // The body stays mounted for the leave transition, dropped after it.
    expect(drawerIntegration.value).toBe('serper');
    onDrawerClosed();
    expect(drawerIntegration.value).toBeNull();
  });

  it('quick-toggle opens the drawer instead when enabling without credentials', () => {
    config.value = makeSnapshot({ serper: { enabled: false } });
    const { isDrawerOpen, drawerIntegration, toggleIntegration } =
      useIntegrationsSection();

    toggleIntegration('serper');

    expect(toggleProviderEnabled).not.toHaveBeenCalled();
    expect(isDrawerOpen.value).toBe(true);
    expect(drawerIntegration.value).toBe('serper');
  });

  it('quick-toggle flips a configured integration instantly', () => {
    config.value = makeSnapshot({
      serper: { enabled: false, apiKey: 'sk-123' },
    });
    const { isDrawerOpen, toggleIntegration, tiles } = useIntegrationsSection();

    const serper = tiles.value.find((tile) => tile.meta.id === 'serper');
    expect(serper?.stateTone).toBe('warn');
    toggleIntegration('serper');

    expect(toggleProviderEnabled).toHaveBeenCalledWith('serper');
    expect(isDrawerOpen.value).toBe(false);
  });

  it('does not quick-toggle a non-toggleable integration', () => {
    const { toggleIntegration } = useIntegrationsSection();

    toggleIntegration('sources');

    expect(toggleProviderEnabled).not.toHaveBeenCalled();
  });
});
