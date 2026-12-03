import {
  Clapperboard,
  Globe,
  Image,
  Images,
  Key,
  Languages,
  Link,
  Search,
} from '@lucide/vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Ref } from 'vue';

import type {
  ObsidianIntegrationConfig,
  ObsidianStatusSnapshot,
} from '@/api/obsidian.api.types';

import { useChatPromptActionBar } from './use-chat-prompt-action-bar';

/** Mutable reactive inputs owned by the mocked dependency composables. The
 * mock factories assign the refs once on first call; tests mutate `.value`
 * between cases to drive the bar's derived computeds. */
const refs = vi.hoisted(() => ({})) as {
  conversationId: Ref<string>;
  conversation: Ref<Record<string, unknown> | null>;
  selectedModelObj: Ref<{ capabilities?: string[] }>;
  defaultContextSize: Ref<number>;
  searchEngineState: Ref<string>;
  searchSources: Ref<{ key: string; enabled: boolean }[]>;
  eodhdState: Ref<{ enabled: boolean; available: boolean }>;
  obsidianConfig: Ref<ObsidianIntegrationConfig | null>;
  obsidianStatus: Ref<ObsidianStatusSnapshot | null>;
  obsidianLoaded: Ref<boolean>;
};

/** Stable mock functions and non-reactive inputs the stores read. */
const state = vi.hoisted(() => ({
  onMounted: vi.fn(),
  onActivated: vi.fn(),
  onDeactivated: vi.fn(),
  onUnmounted: vi.fn(),
  refreshObsidian: vi.fn(),
  startObsidianPolling: vi.fn(),
  stopObsidianPolling: vi.fn(),
  ensureConversation: vi.fn(),
  patchConversation: vi.fn(),
  toastError: vi.fn(),
  t: vi.fn((key: string, params?: Record<string, unknown>) => {
    const values = params ? Object.values(params) : [];
    return values.length ? `${key}[${values.join('|')}]` : key;
  }),
  // models store
  selectedModel: 'gpt-4o',
  fetchModels: vi.fn(),
  // settings stores
  getConversationScrollMode: vi.fn(),
  setConversationScrollMode: vi.fn(),
  getSourceMenuCollapsed: vi.fn(),
  setSourceMenuCollapsed: vi.fn(),
  getSourceMenuAlwaysShow: vi.fn(),
  sourceMenuCollapsed: false,
  viewMenuCollapsed: false,
  sourceMenuAlwaysShow: false,
  viewMenuAlwaysShow: false,
  collapsedSections: {
    sources: false,
    keyFindings: false,
    internationalCoverage: false,
  },
  mediaPresentations: { image: 'gallery', video: 'gallery' },
}));

vi.mock('vue', async () => {
  const actual = await vi.importActual<typeof import('vue')>('vue');
  return {
    ...actual,
    onMounted: state.onMounted,
    onActivated: state.onActivated,
    onDeactivated: state.onDeactivated,
    onUnmounted: state.onUnmounted,
  };
});

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: state.t }),
}));

vi.mock('@/components/app/composables/use-model-catalog', () => ({
  useModelCatalog: () => ({ fetchModels: state.fetchModels }),
}));

vi.mock('@/composables/use-toast/use-toast', () => ({
  useToast: () => ({ error: state.toastError }),
}));

vi.mock('@/stores/models/models.store', () => ({
  useModelsStore: () => ({
    get selectedModel() {
      return state.selectedModel;
    },
  }),
}));

vi.mock(
  '@/stores/chat/chat-navigation-settings/chat-navigation-settings.store',
  () => ({
    useChatNavigationSettingsStore: () => ({
      getConversationScrollMode: state.getConversationScrollMode,
      setConversationScrollMode: state.setConversationScrollMode,
    }),
  }),
);

vi.mock(
  '@/stores/chat/prompt-menu-settings/prompt-menu-settings.store',
  () => ({
    usePromptMenuSettingsStore: () => ({
      getSourceMenuCollapsed: state.getSourceMenuCollapsed,
      setSourceMenuCollapsed: state.setSourceMenuCollapsed,
      getSourceMenuAlwaysShow: state.getSourceMenuAlwaysShow,
    }),
  }),
);

vi.mock(
  '@/stores/chat/assistant-response-settings/assistant-response-settings.store',
  () => ({
    useAssistantResponseSettingsStore: () => ({
      collapsedSections: state.collapsedSections,
      mediaPresentations: state.mediaPresentations,
    }),
  }),
);

vi.mock('../../composables/use-chat-conversation', async () => {
  const { ref } = await import('vue');
  refs.conversationId = ref('conv-1');
  refs.conversation = ref<Record<string, unknown> | null>({});
  refs.selectedModelObj = ref<{ capabilities?: string[] }>({
    capabilities: ['vision'],
  });
  return {
    useChatConversation: () => ({
      conversationId: refs.conversationId,
      conversation: refs.conversation,
      selectedModelObj: refs.selectedModelObj,
    }),
  };
});

vi.mock('../../composables/use-chat-context-size', async () => {
  const { ref } = await import('vue');
  refs.defaultContextSize = ref(4096);
  return {
    useChatContextSize: () => ({
      defaultContextSize: refs.defaultContextSize,
    }),
  };
});

vi.mock('../../composables/use-search-engine-availability', async () => {
  const { ref } = await import('vue');
  refs.searchEngineState = ref('enabled');
  refs.searchSources = ref<{ key: string; enabled: boolean }[]>([]);
  refs.eodhdState = ref<{ enabled: boolean; available: boolean }>({
    enabled: false,
    available: true,
  });
  return {
    useSearchEngineAvailability: () => ({
      searchEngineState: refs.searchEngineState,
      searchSources: refs.searchSources,
      eodhdState: refs.eodhdState,
    }),
  };
});

vi.mock('../../composables/use-conversation-catalog', () => ({
  useConversationCatalog: () => ({
    ensureConversation: state.ensureConversation,
  }),
}));

vi.mock('../../composables/use-conversation-configuration', () => ({
  useConversationConfiguration: () => ({
    patchConversation: state.patchConversation,
  }),
}));

vi.mock('../../composables/use-obsidian-availability', async () => {
  const { ref } = await import('vue');
  refs.obsidianConfig = ref<ObsidianIntegrationConfig | null>(null);
  refs.obsidianStatus = ref<ObsidianStatusSnapshot | null>(null);
  refs.obsidianLoaded = ref(false);
  return {
    useObsidianAvailability: () => ({
      config: refs.obsidianConfig,
      status: refs.obsidianStatus,
      isLoaded: refs.obsidianLoaded,
      refresh: state.refreshObsidian,
      startPolling: state.startObsidianPolling,
      stopPolling: state.stopObsidianPolling,
    }),
  };
});

function setup() {
  return useChatPromptActionBar();
}

function setReadyObsidian(autoSave: boolean): void {
  refs.obsidianConfig.value = {
    enabled: true,
    baseUrl: 'https://obsidian.lan:27124',
    apiKey: 'secret',
    vaultFolder: 'tripleF',
    requestTimeoutMs: 5000,
  };
  refs.obsidianStatus.value = {
    state: 'ready',
    checkedAt: '2026-01-01T00:00:00Z',
  };
  refs.obsidianLoaded.value = true;
  refs.conversation.value = { id: 'conv-1', obsidianAutoSave: autoSave };
}

describe('useChatPromptActionBar', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    refs.conversationId.value = 'conv-1';
    refs.conversation.value = {};
    refs.selectedModelObj.value = { capabilities: ['vision'] };
    refs.defaultContextSize.value = 4096;
    refs.searchEngineState.value = 'enabled';
    refs.searchSources.value = [];
    refs.eodhdState.value = { enabled: false, available: true };
    refs.obsidianConfig.value = null;
    refs.obsidianStatus.value = null;
    refs.obsidianLoaded.value = false;

    state.refreshObsidian.mockResolvedValue(undefined);
    state.patchConversation.mockResolvedValue(undefined);
    state.ensureConversation.mockReturnValue({ id: 'created-conversation' });
    state.selectedModel = 'gpt-4o';
    state.sourceMenuCollapsed = false;
    state.viewMenuCollapsed = false;
    state.sourceMenuAlwaysShow = false;
    state.viewMenuAlwaysShow = false;
    state.collapsedSections.sources = false;
    state.collapsedSections.keyFindings = false;
    state.collapsedSections.internationalCoverage = false;
    state.mediaPresentations.image = 'gallery';
    state.mediaPresentations.video = 'gallery';

    state.getConversationScrollMode.mockReturnValue('carousel');
    state.getSourceMenuCollapsed.mockImplementation((...args) =>
      args[1] === 'sources'
        ? state.sourceMenuCollapsed
        : state.viewMenuCollapsed,
    );
    state.getSourceMenuAlwaysShow.mockImplementation((...args) =>
      args[1] === 'sources'
        ? state.sourceMenuAlwaysShow
        : state.viewMenuAlwaysShow,
    );
  });

  it('derives the selected model name from the conversation, falling back to the store', () => {
    refs.conversation.value = { model: 'claude-3' };
    expect(setup().hasNoModelSelected.value).toBe(false);

    refs.conversation.value = {};
    expect(setup().hasNoModelSelected.value).toBe(false);

    state.selectedModel = '';
    expect(setup().hasNoModelSelected.value).toBe(true);
  });

  it('derives think and context-size defaults from the conversation', () => {
    const { currentThinkValue, currentContextSizeValue } = setup();
    expect(currentThinkValue.value).toBe('medium');
    expect(currentContextSizeValue.value).toBe(4096);

    refs.conversation.value = { think: 'high', numCtx: 8192 };
    expect(setup().currentThinkValue.value).toBe('high');
    expect(setup().currentContextSizeValue.value).toBe(8192);
  });

  it('flips scroll mode between carousel and native', () => {
    setup().toggleScrollMode();
    expect(state.setConversationScrollMode).toHaveBeenCalledWith(
      'conv-1',
      'native',
    );

    state.getConversationScrollMode.mockReturnValue('native');
    setup().toggleScrollMode();
    expect(state.setConversationScrollMode).toHaveBeenCalledWith(
      'conv-1',
      'carousel',
    );
  });

  it('localizes the scroll-mode title', () => {
    const { scrollModeTitle } = setup();
    expect(scrollModeTitle.value).toBe('common.scrollModeCarousel');

    state.getConversationScrollMode.mockReturnValue('native');
    expect(setup().scrollModeTitle.value).toBe('common.scrollModeNative');
  });

  it('reads the source and view menu collapse/always-show state', () => {
    state.sourceMenuCollapsed = true;
    state.viewMenuAlwaysShow = true;

    const {
      isSourceMenuCollapsed,
      isViewMenuCollapsed,
      shouldSourceMenuAlwaysShow,
      shouldViewMenuAlwaysShow,
    } = setup();

    expect(isSourceMenuCollapsed.value).toBe(true);
    expect(isViewMenuCollapsed.value).toBe(false);
    expect(shouldSourceMenuAlwaysShow.value).toBe(false);
    expect(shouldViewMenuAlwaysShow.value).toBe(true);
  });

  it('toggles the source and view menus to the opposite collapse state', () => {
    setup().toggleSourceMenuCollapsed();
    expect(state.setSourceMenuCollapsed).toHaveBeenCalledWith(
      'conv-1',
      'sources',
      true,
    );

    state.sourceMenuCollapsed = true;
    setup().toggleSourceMenuCollapsed();
    expect(state.setSourceMenuCollapsed).toHaveBeenCalledWith(
      'conv-1',
      'sources',
      false,
    );

    setup().toggleViewMenuCollapsed();
    expect(state.setSourceMenuCollapsed).toHaveBeenCalledWith(
      'conv-1',
      'view',
      true,
    );
  });

  it('derives one section toggle per response section with hide labels', () => {
    const { sectionToggles } = setup();

    expect(sectionToggles.value).toEqual([
      {
        key: 'sources',
        icon: Link,
        hidden: false,
        title: 'common.hideSectionWithName[common.sources]',
      },
      {
        key: 'keyFindings',
        icon: Key,
        hidden: false,
        title: 'common.hideSectionWithName[common.keyFindings]',
      },
      {
        key: 'internationalCoverage',
        icon: Languages,
        hidden: false,
        title: 'common.hideSectionWithName[common.internationalCoverage]',
      },
    ]);
  });

  it('switches the section toggle to a show label when hidden', () => {
    state.collapsedSections.sources = true;

    const { sectionToggles } = setup();
    expect(sectionToggles.value[0]).toEqual({
      key: 'sources',
      icon: Link,
      hidden: true,
      title: 'common.showSectionWithName[common.sources]',
    });
  });

  it('derives gallery/list switch labels from the media presentation', () => {
    const { presentationToggles } = setup();

    expect(presentationToggles.value).toEqual([
      {
        key: 'gallery',
        media: 'image',
        icon: Images,
        presentation: 'gallery',
        title: 'common.switchToImageList',
      },
      {
        key: 'videoGallery',
        media: 'video',
        icon: Clapperboard,
        presentation: 'gallery',
        title: 'common.switchToVideoList',
      },
    ]);

    state.mediaPresentations.image = 'list';
    expect(setup().presentationToggles.value[0].title).toBe(
      'common.switchToImageGallery',
    );
  });

  it('maps search sources into tags, falling back for unknown keys', () => {
    refs.searchSources.value = [
      { key: 'web', enabled: true },
      { key: 'images', enabled: false },
      { key: 'unknown', enabled: true },
    ];

    expect(setup().sourceTags.value).toEqual([
      {
        key: 'web',
        enabled: true,
        icon: Globe,
        title: 'common.sourceEnabled[web]',
      },
      {
        key: 'images',
        enabled: false,
        icon: Image,
        title: 'common.sourceDisabled[images]',
      },
      {
        key: 'unknown',
        enabled: true,
        icon: Search,
        title: 'common.sourceEnabled[unknown]',
      },
    ]);
  });

  it('shows the prompt-actions indicator whenever the engine state is known', () => {
    expect(setup().actionsClass.value).toEqual({
      'prompt-actions': true,
      'prompt-actions--with-indicator': true,
    });

    refs.searchEngineState.value = 'unknown';
    expect(setup().actionsClass.value).toEqual({
      'prompt-actions': true,
      'prompt-actions--with-indicator': false,
    });
  });

  it('localizes the engine, EODHD, and file-select titles', () => {
    const {
      searchEngineToggleTitle,
      eodhdToggleTitle,
      noSearchEngineTitle,
      fileSelectTitle,
    } = setup();

    expect(searchEngineToggleTitle.value).toBe('common.searchEngineConnected');
    expect(eodhdToggleTitle.value).toBe('common.eodhdDisabled');
    expect(noSearchEngineTitle.value).toBe(
      'common.noSearchEngineConnectedDesc',
    );
    expect(fileSelectTitle.value).toBe('common.selectFiles');

    refs.selectedModelObj.value = { capabilities: [] };
    expect(setup().fileSelectTitle.value).toBe('common.fileSelectNoImages');

    refs.eodhdState.value = { enabled: true, available: true };
    expect(setup().eodhdToggleTitle.value).toBe('common.eodhdEnabled');
  });

  it('refreshes the model catalog silently on prompt focus', () => {
    setup().onPromptFocus();
    expect(state.fetchModels).toHaveBeenCalledWith({ silent: true });
  });

  it('derives the Obsidian control state and title from availability and conversation', () => {
    setReadyObsidian(false);
    const { obsidianState, obsidianTitle } = setup();

    expect(obsidianState.value).toBe('grey');
    expect(obsidianTitle.value).toBe('common.obsidianEnableAutonomy');

    refs.conversation.value = { id: 'conv-1', obsidianAutoSave: true };
    expect(obsidianState.value).toBe('green');
    expect(obsidianTitle.value).toBe('common.obsidianDisableAutonomy');

    refs.obsidianLoaded.value = false;
    expect(obsidianState.value).toBe('hidden');
    expect(obsidianTitle.value).toBe('');
  });

  it('registers Obsidian polling with the component lifecycle', () => {
    setup();

    expect(state.onMounted).toHaveBeenCalledWith(state.startObsidianPolling);
    expect(state.onDeactivated).toHaveBeenCalledWith(state.stopObsidianPolling);
    expect(state.onUnmounted).toHaveBeenCalledWith(state.stopObsidianPolling);

    const activate = state.onActivated.mock.calls[0][0] as () => void;
    activate();
    expect(state.startObsidianPolling).toHaveBeenCalledOnce();
    expect(state.refreshObsidian).toHaveBeenCalledWith();
  });

  it('ignores unavailable Obsidian without retrying or changing the conversation', async () => {
    setReadyObsidian(false);
    refs.obsidianStatus.value = {
      state: 'unreachable',
      checkedAt: '2026-01-01T00:01:00Z',
    };

    await setup().activateObsidian();

    expect(state.refreshObsidian).not.toHaveBeenCalled();
    expect(state.patchConversation).not.toHaveBeenCalled();
  });

  it('enables and disables Obsidian auto-save on the active conversation', async () => {
    setReadyObsidian(false);
    await setup().activateObsidian();
    expect(state.patchConversation).toHaveBeenCalledWith('conv-1', {
      obsidianAutoSave: true,
    });

    setReadyObsidian(true);
    await setup().activateObsidian();
    expect(state.patchConversation).toHaveBeenCalledWith('conv-1', {
      obsidianAutoSave: false,
    });
    expect(state.ensureConversation).not.toHaveBeenCalled();
  });

  it('ensures a conversation before enabling Obsidian auto-save', async () => {
    setReadyObsidian(false);
    refs.conversation.value = null;

    await setup().activateObsidian();

    expect(state.ensureConversation).toHaveBeenCalledOnce();
    expect(state.patchConversation).toHaveBeenCalledWith(
      'created-conversation',
      { obsidianAutoSave: true },
    );
  });

  it('shows a localized toast when the Obsidian update fails', async () => {
    setReadyObsidian(false);
    state.patchConversation.mockRejectedValueOnce(new Error('write failed'));

    await setup().activateObsidian();

    expect(state.toastError).toHaveBeenCalledWith('toast.failedUpdateObsidian');
  });
});
