import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, type Ref, ref } from 'vue';

import type { ProviderOverridesSnapshot } from '../settings-config.model';
import IntegrationsSection from './IntegrationsSection.vue';

let config: Ref<ProviderOverridesSnapshot>;
let isLoading: Ref<boolean>;
let hasError: Ref<boolean>;

vi.mock('../composables/use-settings-config', () => ({
  useSettingsConfig: () => ({
    config,
    isLoading,
    hasError,
    resetProvider: vi.fn(),
    patchConfig: vi.fn(),
    toggleProviderEnabled: vi.fn(),
    toggleEndpoint: vi.fn(),
    updateEndpointResults: vi.fn(),
    updateApiKey: vi.fn(),
  }),
}));

vi.mock('@/components/chat/composables/use-obsidian-availability', () => ({
  useObsidianAvailability: () => ({
    status: ref(null),
    refresh: vi.fn(),
  }),
}));

const OFF = { enabled: false, results: 0 };

function makeConfig(): ProviderOverridesSnapshot {
  return {
    serper: {
      enabled: false,
      web: OFF,
      images: OFF,
      news: OFF,
      places: OFF,
      shopping: OFF,
      reviews: OFF,
      videos: OFF,
      scrape: { enabled: false },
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
    youtube: { enabled: false, videos: OFF },
    eodhd: {
      enabled: false,
      search: OFF,
      quote: OFF,
      history: OFF,
      technical: OFF,
      intraday: OFF,
      news: OFF,
      fundamentals: OFF,
    },
    sources: {
      preferred: [],
      blocked: [],
      imageTaskReferenceCount: 4,
    },
    ollama: { host: 'https://ollama.test' },
    obsidian: {
      enabled: true,
      baseUrl: 'https://obsidian.test:27124',
      apiKey: '****************',
      vaultFolder: 'tripleF',
      requestTimeoutMs: 5000,
    },
  };
}

const IntegrationTileStub = {
  props: { name: { type: String, required: true } },
  emits: ['open'],
  template:
    '<button type="button" class="integration-tile" @click="$emit(\'open\')">{{ name }}</button>',
};

const ObsidianSectionStub = {
  props: { config: { type: Object, required: true } },
  template:
    '<input data-test="obsidian-url" :value="config.baseUrl" aria-label="Obsidian URL" />',
};

describe('IntegrationsSection', () => {
  let wrapper: VueWrapper | undefined;

  beforeEach(() => {
    config = ref(makeConfig());
    isLoading = ref(false);
    hasError = ref(false);
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = '';
    document.body.style.overflow = '';
  });

  it('keeps an integration drawer and its draft mounted during a settings refresh', async () => {
    wrapper = mount(IntegrationsSection, {
      attachTo: document.body,
      global: {
        stubs: {
          IntegrationTile: IntegrationTileStub,
          SerperSection: true,
          BrightDataSection: true,
          YoutubeSection: true,
          EodhdSection: true,
          ObsidianSection: ObsidianSectionStub,
          SourcesPanel: true,
        },
      },
    });

    const obsidianTile = wrapper
      .findAll('button.integration-tile')
      .find((tile) => tile.text() === 'Obsidian');
    expect(obsidianTile).toBeDefined();
    await obsidianTile!.trigger('click');
    await nextTick();

    const dialog = document.body.querySelector('[role="dialog"]');
    const input = document.body.querySelector<HTMLInputElement>(
      '[data-test="obsidian-url"]',
    );
    expect(dialog).not.toBeNull();
    expect(input).not.toBeNull();
    input!.value = 'https://draft.obsidian.test:27124';

    isLoading.value = true;
    await nextTick();

    expect(document.body.querySelector('[role="dialog"]')).toBe(dialog);
    expect(
      document.body.querySelector<HTMLInputElement>(
        '[data-test="obsidian-url"]',
      ),
    ).toBe(input);
    expect(input!.value).toBe('https://draft.obsidian.test:27124');
  });
});
