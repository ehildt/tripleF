import type {
  ObsidianIntegrationConfig,
  ObsidianStatusSnapshot,
} from '@/api/obsidian.api.types';

/** Visual and interaction state exposed by the Obsidian menu control. */
export type ObsidianControlState =
  'hidden' | 'grey' | 'red' | 'yellow' | 'green';

/** Inputs used to resolve Obsidian menu visibility, health, and permission. */
export interface ResolveObsidianControlStateParams {
  /** Saved integration settings, or null when unavailable. */
  config: ObsidianIntegrationConfig | null;
  /** Latest safe health snapshot, or null before a probe completes. */
  status: ObsidianStatusSnapshot | null;
  /** Whether integration settings have finished loading. */
  loaded: boolean;
  /** Whether the active conversation permits autonomous curation. */
  autoSave: boolean;
}
