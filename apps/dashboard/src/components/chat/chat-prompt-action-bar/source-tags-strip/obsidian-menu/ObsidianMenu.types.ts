import type { ObsidianControlState } from './resolve-obsidian-control-state.helper.types';

/** Props for the Obsidian integration menu trigger and status popover. */
export interface ObsidianMenuProps {
  /** Resolved availability, configuration, and health state shown by the menu. */
  state: ObsidianControlState;
  /** Localized trigger tooltip and accessible label. */
  title: string;
}
