import type { ComputedRef } from 'vue';

import type { PromptActionsProps } from '../prompt-actions/PromptActions.types';
import type { ObsidianControlState } from '../source-tags-strip/obsidian-menu/resolve-obsidian-control-state.helper.types';
import type { SourcesMenuProps } from '../source-tags-strip/sources-menu/SourcesMenu.types';
import type { ViewMenuProps } from '../source-tags-strip/view-menu/ViewMenu.types';

/** Public display state and actions owned by the prompt action bar. */
export interface ChatPromptActionBarSurface {
  /** Refreshes the model catalog without presenting a loading transition. */
  onPromptFocus: () => void;
  /** Localized file-picker tooltip for the active model's capabilities. */
  fileSelectTitle: ComputedRef<string>;
  /** Grid classes for the prompt actions row and its activity indicator. */
  actionsClass: ComputedRef<PromptActionsProps['actionsClass']>;
  /** Search-source toggles derived for the sources menu. */
  sourceTags: ComputedRef<SourcesMenuProps['sourceTags']>;
  /** Localized tooltip for the search-engine toggle. */
  searchEngineToggleTitle: ComputedRef<string>;
  /** Localized tooltip for the EODHD source toggle. */
  eodhdToggleTitle: ComputedRef<string>;
  /** Localized explanation shown when no search engine is configured. */
  noSearchEngineTitle: ComputedRef<string>;
  /** Active exchange-list scrolling mode. */
  scrollMode: ComputedRef<ViewMenuProps['scrollMode']>;
  /** Switches between native and carousel scrolling. */
  toggleScrollMode: () => void;
  /** Localized tooltip describing the available scroll-mode switch. */
  scrollModeTitle: ComputedRef<string>;
  /** Whether the sources menu is collapsed. */
  isSourceMenuCollapsed: ComputedRef<boolean>;
  /** Toggles the sources menu between collapsed and expanded states. */
  toggleSourceMenuCollapsed: () => void;
  /** Localized tooltip for the sources-menu collapse toggle. */
  sourceMenuToggleTitle: ComputedRef<string>;
  /** Whether the sources menu should remain expanded. */
  shouldSourceMenuAlwaysShow: ComputedRef<boolean>;
  /** Whether the view menu is collapsed. */
  isViewMenuCollapsed: ComputedRef<boolean>;
  /** Toggles the view menu between collapsed and expanded states. */
  toggleViewMenuCollapsed: () => void;
  /** Localized tooltip for the view-menu collapse toggle. */
  viewMenuToggleTitle: ComputedRef<string>;
  /** Whether the view menu should remain expanded. */
  shouldViewMenuAlwaysShow: ComputedRef<boolean>;
  /** Response-section visibility toggles derived for the view menu. */
  sectionToggles: ComputedRef<ViewMenuProps['sectionToggles']>;
  /** Media presentation toggles derived for the view menu. */
  presentationToggles: ComputedRef<ViewMenuProps['presentationToggles']>;
  /** Active think option, including its default before conversation selection. */
  currentThinkValue: ComputedRef<PromptActionsProps['thinkValue']>;
  /** Active context-size option, including the model-clamped default. */
  currentContextSizeValue: ComputedRef<PromptActionsProps['contextSizeValue']>;
  /** Whether no model is selected for the active conversation. */
  hasNoModelSelected: ComputedRef<boolean>;
  /** Presentation state of the Obsidian autonomy control. */
  obsidianState: ComputedRef<ObsidianControlState>;
  /** Localized tooltip for the current Obsidian control state. */
  obsidianTitle: ComputedRef<string>;
  /** Retries Obsidian availability or changes conversation auto-save permission. */
  activateObsidian: () => Promise<void>;
}
