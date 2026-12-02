import { computed, type ComputedRef, type Ref, ref } from 'vue';

import { useObsidianAvailability } from '@/components/chat/composables/use-obsidian-availability';
import { i18n } from '@/i18n/i18n';

import { useSettingsConfig } from '../../composables/use-settings-config';
import type {
  ProviderKey,
  ProviderOverridesSnapshot,
} from '../../settings-config.model';
import type { BrightDataSectionEmits } from '../bright-data-section/BrightDataSection.types';
import type { IntegrationTileStateTone } from '../integration-tile/IntegrationTile.types';
import { INTEGRATIONS } from '../integrations.constant';
import type { IntegrationId } from '../integrations.model';
import type { ObsidianSectionEmits } from '../obsidian-section/ObsidianSection.types';
import type { SourcesPanelEmits } from '../sources-panel/SourcesPanel.types';
import type { IntegrationTileView } from './use-integrations-section.types';

type ResultsProvider = 'serper' | 'brightData' | 'youtube' | 'eodhd';

interface EndpointResultUpdate {
  /** Endpoint configuration key being updated. */
  name: string;
  /** Raw result-count input from the endpoint form. */
  value: string;
}

interface IntegrationsSectionSurface {
  /** Per-caller settings service retained as one namespace to preserve wiring. */
  settings: ReturnType<typeof useSettingsConfig>;
  /** Localized integration tiles derived from the current settings snapshot. */
  tiles: ComputedRef<IntegrationTileView[]>;
  /** Integration whose drawer body remains mounted through its leave transition. */
  drawerIntegration: Ref<IntegrationId | null>;
  /** Whether the integration drawer is open. */
  isDrawerOpen: Ref<boolean>;
  /** Localized title of the active integration drawer. */
  drawerTitle: ComputedRef<string>;
  /** Opens an integration and refreshes Obsidian availability when relevant. */
  handleOpenIntegration: (id: IntegrationId) => void;
  /** Starts the drawer close transition. */
  closeIntegration: () => void;
  /** Drops the drawer body after its leave transition finishes. */
  onDrawerClosed: () => void;
  /** Applies credential gating before toggling an integration. */
  toggleIntegration: (id: IntegrationId) => void;
  /** Persists a capped endpoint result count. */
  handleUpdateResults: (
    provider: ResultsProvider,
    maxResults: number | Record<string, number>,
    payload: EndpointResultUpdate,
  ) => void;
  /** Persists a Bright Data zone change with an optimistic local echo. */
  handleZoneChange: (payload: BrightDataSectionEmits['zoneChange'][0]) => void;
  /** Persists a sources-panel change with an optimistic local echo. */
  handleSourcesPatch: (payload: SourcesPanelEmits['patch'][0]) => void;
  /** Clears one preferred or blocked source list. */
  handleSourcesReset: (key: SourcesPanelEmits['reset'][0]) => void;
  /** Persists an Obsidian setting and refreshes availability. */
  handleObsidianPatch: (
    payload: ObsidianSectionEmits['patch'][0],
  ) => Promise<void>;
  /** Toggles Obsidian and refreshes availability. */
  handleObsidianToggle: () => Promise<void>;
  /** Resets Obsidian configuration and refreshes availability. */
  handleObsidianReset: () => Promise<void>;
  /** Saves an Obsidian API key and refreshes availability after success. */
  handleObsidianApiKey: (apiKey: string) => Promise<boolean>;
}

/** Read the enabled flag straight from the snapshot section, if it has one. */
function getProviderEnabledState(
  config: ProviderOverridesSnapshot | null,
  id: IntegrationId,
): boolean | null {
  const section = config?.[id] as { enabled?: boolean } | undefined;
  return section && 'enabled' in section ? !!section.enabled : null;
}

function getIntegrationTileStateTone(
  isEnabled: boolean | null,
  isConfigured: boolean,
): IntegrationTileStateTone {
  if (isEnabled === null) return null;
  if (isEnabled) return 'ok';
  return isConfigured ? 'warn' : 'error';
}

/**
 * Own the integrations grid, drawer state, and feature workflows. The
 * per-caller settings service stays under one namespace so its state and
 * actions remain wired together without proxying its members individually.
 */
export function useIntegrationsSection(): IntegrationsSectionSurface {
  const settings = useSettingsConfig();
  const { refresh: refreshObsidian } = useObsidianAvailability();
  const { config } = settings;

  /** Which integration's drawer is mounted (kept during the leave transition). */
  const drawerIntegration = ref<IntegrationId | null>(null);
  const isDrawerOpen = ref(false);

  const tiles = computed<IntegrationTileView[]>(() =>
    INTEGRATIONS.map((meta) => {
      const isEnabled = getProviderEnabledState(config.value, meta.id);
      const isConfigured = config.value
        ? meta.isConfigured(config.value)
        : false;
      const name = i18n.global.t(meta.nameKey);
      return {
        meta,
        name,
        description: i18n.global.t(meta.descriptionKey),
        isEnabled,
        isConfigured,
        stateTone: getIntegrationTileStateTone(isEnabled, isConfigured),
        toggleTitle: meta.toggleTitleKey
          ? i18n.global.t(meta.toggleTitleKey)
          : undefined,
        openLabel: i18n.global.t('common.integrationOpenConfig', { name }),
      };
    }),
  );

  const drawerMeta = computed(
    () =>
      INTEGRATIONS.find((meta) => meta.id === drawerIntegration.value) ?? null,
  );

  const drawerTitle = computed(() =>
    drawerMeta.value ? i18n.global.t(drawerMeta.value.nameKey) : '',
  );

  function openIntegration(id: IntegrationId): void {
    drawerIntegration.value = id;
    isDrawerOpen.value = true;
  }

  function handleOpenIntegration(id: IntegrationId): void {
    openIntegration(id);
    if (id === 'obsidian') void refreshObsidian();
  }

  function closeIntegration(): void {
    isDrawerOpen.value = false;
  }

  /** Slide-over leave transition finished — drop the drawer body. */
  function onDrawerClosed(): void {
    drawerIntegration.value = null;
  }

  /**
   * Quick-toggle on a tile. Enabling requires credentials: without them the
   * click falls through to the configuration drawer instead. Disabling and
   * re-enabling a configured integration flip the switch instantly.
   */
  function toggleIntegration(id: IntegrationId): void {
    const meta = INTEGRATIONS.find((entry) => entry.id === id);
    if (!meta?.toggleable || !config.value) return;
    if (
      !getProviderEnabledState(config.value, id) &&
      !meta.isConfigured(config.value)
    ) {
      openIntegration(id);
      return;
    }
    void settings.toggleProviderEnabled(id as ProviderKey);
  }

  function handleUpdateResults(
    provider: ResultsProvider,
    maxResults: number | Record<string, number>,
    { name, value }: EndpointResultUpdate,
  ): void {
    settings.updateEndpointResults(
      provider,
      name,
      value,
      typeof maxResults === 'number' ? maxResults : (maxResults[name] ?? 200),
    );
  }

  function handleZoneChange({
    zone,
    value,
  }: BrightDataSectionEmits['zoneChange'][0]): void {
    if (!config.value) return;
    // Optimistic local echo — the session-overrides merge keeps it on refresh.
    config.value.brightData[zone] = value;
    void settings.patchConfig('brightData', zone, value);
  }

  function handleSourcesPatch({
    key,
    value,
  }: SourcesPanelEmits['patch'][0]): void {
    // Optimistic local echo — the session-overrides merge keeps it on refresh.
    const sources = config.value?.sources;
    if (sources) {
      if (key === 'imageTaskReferenceCount') {
        sources.imageTaskReferenceCount = value;
      } else {
        sources[key] = value;
      }
    }
    void settings.patchConfig('sources', key, value);
  }

  function handleSourcesReset(key: SourcesPanelEmits['reset'][0]): void {
    if (config.value?.sources) {
      config.value.sources[key] = [];
    }
    void settings.patchConfig('sources', key, []);
  }

  async function handleObsidianPatch({
    key,
    value,
  }: ObsidianSectionEmits['patch'][0]): Promise<void> {
    const obsidian = config.value?.obsidian;
    if (obsidian) {
      if (key === 'requestTimeoutMs' && typeof value === 'number') {
        obsidian.requestTimeoutMs = value;
      } else if (key !== 'requestTimeoutMs' && typeof value === 'string') {
        obsidian[key] = value;
      }
    }
    await settings.patchConfig('obsidian', key, value);
    await refreshObsidian(true);
  }

  async function handleObsidianToggle(): Promise<void> {
    await settings.toggleProviderEnabled('obsidian');
    await refreshObsidian(true);
  }

  async function handleObsidianReset(): Promise<void> {
    await settings.resetProvider('obsidian');
    await refreshObsidian(true);
  }

  async function handleObsidianApiKey(apiKey: string): Promise<boolean> {
    const saved = await settings.updateApiKey('obsidian', apiKey);
    if (saved) await refreshObsidian(true);
    return saved;
  }

  return {
    settings,
    tiles,
    drawerIntegration,
    isDrawerOpen,
    drawerTitle,
    handleOpenIntegration,
    closeIntegration,
    onDrawerClosed,
    toggleIntegration,
    handleUpdateResults,
    handleZoneChange,
    handleSourcesPatch,
    handleSourcesReset,
    handleObsidianPatch,
    handleObsidianToggle,
    handleObsidianReset,
    handleObsidianApiKey,
  };
}
