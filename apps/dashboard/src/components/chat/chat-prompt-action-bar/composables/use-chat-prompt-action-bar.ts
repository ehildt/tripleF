import {
  computed,
  onActivated,
  onDeactivated,
  onMounted,
  onUnmounted,
} from 'vue';
import { useI18n } from 'vue-i18n';

import { useModelCatalog } from '@/components/app/composables/use-model-catalog';
import { useToast } from '@/composables/use-toast/use-toast';
import { useAssistantResponseSettingsStore } from '@/stores/chat/assistant-response-settings/assistant-response-settings.store';
import type { ScrollMode } from '@/stores/chat/chat-navigation-settings/chat-navigation-settings.model';
import { useChatNavigationSettingsStore } from '@/stores/chat/chat-navigation-settings/chat-navigation-settings.store';
import { usePromptMenuSettingsStore } from '@/stores/chat/prompt-menu-settings/prompt-menu-settings.store';
import { useModelsStore } from '@/stores/models/models.store';

import { useChatContextSize } from '../../composables/use-chat-context-size';
import { useChatConversation } from '../../composables/use-chat-conversation';
import { useConversationCatalog } from '../../composables/use-conversation-catalog';
import { useConversationConfiguration } from '../../composables/use-conversation-configuration';
import { useObsidianAvailability } from '../../composables/use-obsidian-availability';
import { useSearchEngineAvailability } from '../../composables/use-search-engine-availability';
import { resolveObsidianControlState } from '../source-tags-strip/obsidian-menu/resolve-obsidian-control-state.helper';
import { mapPresentationToggle } from './helpers/map-presentation-toggle.helper';
import { mapSectionToggle } from './helpers/map-section-toggle.helper';
import { mapSourceTag } from './helpers/map-source-tag.helper';
import { SEARCH_SOURCE_META } from './search-source-meta.constant';
import type { ChatPromptActionBarSurface } from './use-chat-prompt-action-bar.types';
import {
  PRESENTATION_SWITCH_KEYS,
  PRESENTATION_TOGGLES,
  SECTION_TOGGLES,
} from './view-menu-toggles.constant';

/**
 * The prompt action bar's own derived presentation surface: display
 * derivations, the model capability checks, the localized titles, and the
 * bar-level store toggles (scroll mode, menu collapse, section/presentation
 * visibility), and the Obsidian control workflow and lifecycle. The raw
 * bindings the bar's other controls need — the prompt draft, the
 * think/context/dropdown surfaces, the search-engine toggles, and the
 * file picker — are bound by ChatPromptActionBar.vue directly from their
 * source composables; this composable resolves its own dependencies and
 * never re-exports those members unchanged.
 */
export function useChatPromptActionBar(): ChatPromptActionBarSurface {
  const { t } = useI18n();
  const assistantResponseSettingsStore = useAssistantResponseSettingsStore();
  const chatNavigationSettingsStore = useChatNavigationSettingsStore();
  const promptMenuSettingsStore = usePromptMenuSettingsStore();
  const modelCatalog = useModelCatalog();
  const modelsStore = useModelsStore();
  const conversationCatalog = useConversationCatalog();
  const conversationConfiguration = useConversationConfiguration();
  const toast = useToast();
  const {
    config: obsidianConfig,
    status: obsidianStatus,
    isLoaded: isObsidianLoaded,
    refresh: refreshObsidian,
    startPolling: startObsidianPolling,
    stopPolling: stopObsidianPolling,
  } = useObsidianAvailability();

  const { conversationId, conversation, selectedModelObj } =
    useChatConversation();
  const { defaultContextSize } = useChatContextSize();
  const { searchEngineState, eodhdState, searchSources } =
    useSearchEngineAvailability();

  /** Whether the active conversation has any model picked — name-based so
   * the bar never disables while the catalog is still loading (a selected
   * model whose entry has not resolved yet must still read as "has a model"). */
  const selectedModelName = computed(
    () => conversation.value?.model || modelsStore.selectedModel,
  );
  const hasNoModelSelected = computed(() => !selectedModelName.value);

  /** Vision capability; models without reported capabilities are allowed
   * until their details load, matching the chat model-sync semantics. */
  const isVisionSupported = computed(
    () => selectedModelObj.value?.capabilities?.includes('vision') ?? true,
  );

  const currentThinkValue = computed(
    () => conversation.value?.think || 'medium',
  );

  const currentContextSizeValue = computed(
    () => conversation.value?.numCtx || defaultContextSize.value,
  );

  /** Ambient refresh: the server cache owns freshness, so focus just re-asks. */
  function onPromptFocus() {
    void modelCatalog.fetchModels({ silent: true });
  }

  /** Tooltip shown on the engine toggle when no search engine is configured. */
  const noSearchEngineTitle = computed(() =>
    t('common.noSearchEngineConnectedDesc'),
  );

  const scrollMode = computed(() =>
    chatNavigationSettingsStore.getConversationScrollMode(conversationId.value),
  );

  function toggleScrollMode() {
    const next: ScrollMode =
      scrollMode.value === 'carousel' ? 'native' : 'carousel';
    chatNavigationSettingsStore.setConversationScrollMode(
      conversationId.value,
      next,
    );
  }

  const scrollModeTitle = computed(() =>
    scrollMode.value === 'carousel'
      ? t('common.scrollModeCarousel')
      : t('common.scrollModeNative'),
  );

  const isSourceMenuCollapsed = computed(() =>
    promptMenuSettingsStore.getSourceMenuCollapsed(
      conversationId.value,
      'sources',
    ),
  );

  const isViewMenuCollapsed = computed(() =>
    promptMenuSettingsStore.getSourceMenuCollapsed(
      conversationId.value,
      'view',
    ),
  );

  const shouldSourceMenuAlwaysShow = computed(() =>
    promptMenuSettingsStore.getSourceMenuAlwaysShow(
      conversationId.value,
      'sources',
    ),
  );

  const shouldViewMenuAlwaysShow = computed(() =>
    promptMenuSettingsStore.getSourceMenuAlwaysShow(
      conversationId.value,
      'view',
    ),
  );

  function toggleSourceMenuCollapsed() {
    promptMenuSettingsStore.setSourceMenuCollapsed(
      conversationId.value,
      'sources',
      !isSourceMenuCollapsed.value,
    );
  }

  function toggleViewMenuCollapsed() {
    promptMenuSettingsStore.setSourceMenuCollapsed(
      conversationId.value,
      'view',
      !isViewMenuCollapsed.value,
    );
  }

  const sourceMenuToggleTitle = computed(() =>
    isSourceMenuCollapsed.value
      ? t('common.expandSection')
      : t('common.collapseSection'),
  );

  const viewMenuToggleTitle = computed(() =>
    isViewMenuCollapsed.value
      ? t('common.expandSection')
      : t('common.collapseSection'),
  );

  /** Blue-menu toggles: one per response section type, with its current
   * hidden state and a localized hide/show label — the sections are hidden,
   * not collapsed, so the wording says so. */
  const sectionToggles = computed(() =>
    SECTION_TOGGLES.map((toggle) => {
      const { key, icon, hidden, titleKey } = mapSectionToggle(
        toggle,
        assistantResponseSettingsStore.collapsedSections,
      );
      return {
        key,
        icon,
        hidden,
        title: t(titleKey, { section: t(toggle.labelKey) }),
      };
    }),
  );

  /** Blue-menu media toggles: one per media section type, with its active
   * presentation and a localized switch label. The media sections are never
   * hidden — the toggle flips gallery ↔ list. */
  const presentationToggles = computed(() =>
    PRESENTATION_TOGGLES.map((toggle) => {
      const { key, media, icon, presentation, titleKey } =
        mapPresentationToggle(
          toggle,
          assistantResponseSettingsStore.mediaPresentations,
          PRESENTATION_SWITCH_KEYS,
        );
      return { key, media, icon, presentation, title: t(titleKey) };
    }),
  );

  const fileSelectTitle = computed(() =>
    !isVisionSupported.value
      ? t('common.fileSelectNoImages')
      : t('common.selectFiles'),
  );

  const actionsClass = computed(() => ({
    'prompt-actions': true,
    'prompt-actions--with-indicator': searchEngineState.value !== 'unknown',
  }));

  /**
   * The tags at the top edge of the prompt input — toggle buttons, one per
   * search source. `searchSources` already only contains sources of enabled
   * engines (and excludes EODHD), so the tags render whenever at least one
   * engine is on; the kill switch, API-key gating, and EODHD exclusion all
   * happen upstream. Enabled sources render colored, disabled ones gray;
   * clicking flips the state with immediate visual feedback.
   */
  const sourceTags = computed(() =>
    searchSources.value.map((source) => {
      const { key, enabled, icon, label, titleKey } = mapSourceTag(
        source,
        SEARCH_SOURCE_META,
      );
      return { key, enabled, icon, title: t(titleKey, { label }) };
    }),
  );

  const searchEngineToggleTitle = computed(() =>
    searchEngineState.value === 'enabled'
      ? t('common.searchEngineConnected')
      : t('common.searchEngineDisabled'),
  );

  const eodhdToggleTitle = computed(() =>
    eodhdState.value?.enabled
      ? t('common.eodhdEnabled')
      : t('common.eodhdDisabled'),
  );

  const obsidianState = computed(() =>
    resolveObsidianControlState({
      config: obsidianConfig.value,
      status: obsidianStatus.value,
      loaded: isObsidianLoaded.value,
      autoSave: conversation.value?.obsidianAutoSave ?? false,
    }),
  );

  const obsidianTitle = computed(() => {
    switch (obsidianState.value) {
      case 'grey':
        return t(
          obsidianConfig.value?.enabled
            ? 'common.obsidianIncomplete'
            : 'common.obsidianDisabled',
        );
      case 'red':
        return t('common.obsidianRetry');
      case 'yellow':
        return t('common.obsidianEnableAutonomy');
      case 'green':
        return t('common.obsidianDisableAutonomy');
      default:
        return '';
    }
  });

  async function activateObsidian(): Promise<void> {
    if (obsidianState.value === 'red') {
      await refreshObsidian(true);
      return;
    }

    if (obsidianState.value !== 'yellow' && obsidianState.value !== 'green')
      return;

    const targetConversation =
      conversation.value ?? conversationCatalog.ensureConversation();

    try {
      await conversationConfiguration.patchConversation(targetConversation.id, {
        obsidianAutoSave: obsidianState.value === 'yellow',
      });
    } catch {
      toast.error(t('toast.failedUpdateObsidian'));
    }
  }

  onMounted(startObsidianPolling);
  onActivated(() => {
    startObsidianPolling();
    void refreshObsidian();
  });
  onDeactivated(stopObsidianPolling);
  onUnmounted(stopObsidianPolling);

  return {
    onPromptFocus,
    fileSelectTitle,
    actionsClass,
    sourceTags,
    searchEngineToggleTitle,
    eodhdToggleTitle,
    noSearchEngineTitle,
    scrollMode,
    toggleScrollMode,
    scrollModeTitle,
    isSourceMenuCollapsed,
    toggleSourceMenuCollapsed,
    sourceMenuToggleTitle,
    shouldSourceMenuAlwaysShow,
    isViewMenuCollapsed,
    toggleViewMenuCollapsed,
    viewMenuToggleTitle,
    shouldViewMenuAlwaysShow,
    sectionToggles,
    presentationToggles,
    currentThinkValue,
    currentContextSizeValue,
    hasNoModelSelected,
    obsidianState,
    obsidianTitle,
    activateObsidian,
  };
}
