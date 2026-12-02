import type {
  ObsidianIntegrationConfig,
  ObsidianStatusSnapshot,
} from '@/api/obsidian.api.types';

/** Non-secret Obsidian settings that use the shared patch event. */
export type ObsidianSettingKey =
  'baseUrl' | 'caCertificate' | 'vaultFolder' | 'requestTimeoutMs';

/** One non-secret Obsidian setting change announced by the section. */
export interface ObsidianSettingPatch {
  /** Setting field being changed. */
  key: ObsidianSettingKey;
  /** New string or numeric value supplied by the matching control. */
  value: string | number;
}

/** Inputs for the Obsidian integration configuration section. */
export interface ObsidianSectionProps {
  /** Current Obsidian connection and vault settings. */
  config: ObsidianIntegrationConfig;
  /** Latest health snapshot, or null before a probe completes. */
  status: ObsidianStatusSnapshot | null;
  /** Persist a newly entered API key and report whether it succeeded. */
  updateApiKey: (apiKey: string) => Promise<boolean>;
}

/** User intentions emitted by the Obsidian configuration section. */
export interface ObsidianSectionEmits {
  /** Toggle the integration without discarding its saved settings. */
  toggleEnabled: [];
  /** Patch one non-secret integration setting. */
  patch: [payload: ObsidianSettingPatch];
  /** Reset the integration to its environment defaults. */
  reset: [];
  /** Force a fresh reachability and compatibility check. */
  test: [];
}
