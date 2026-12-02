import type { ComputedRef, Ref } from 'vue';

import type {
  ObsidianIntegrationConfig,
  ObsidianStatusSnapshot,
} from '@/api/obsidian.api.types';

/** Shared Obsidian configuration, health, polling, and outage state. */
export interface ObsidianAvailabilitySurface {
  /** Singleton integration configuration shared by settings and chat. */
  config: Ref<ObsidianIntegrationConfig | null>;
  /** Singleton latest health snapshot, or null before a probe. */
  status: Ref<ObsidianStatusSnapshot | null>;
  /** Whether the integration configuration has finished its first load. */
  isLoaded: Ref<boolean>;
  /** Whether any saved or enabled Obsidian integration is present. */
  hasIntegration: ComputedRef<boolean>;
  /** Refresh configuration and, when complete, its health status. */
  refresh: (force?: boolean) => Promise<void>;
  /** Start focus and interval-driven availability refreshes. */
  startPolling: () => void;
  /** Stop interval and focus listeners owned by the polling lifecycle. */
  stopPolling: () => void;
}
