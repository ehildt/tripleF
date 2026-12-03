import { getCurrentInstance, onMounted, type Ref, ref } from 'vue';

import { getApiUrl } from '@/api/api-url';
import { fetchConfig, saveConfig } from '@/api/config.api';
import { fetchOllamaOverrides } from '@/api/fetch-ollama-overrides.api';
import { resetOllamaOverrides } from '@/api/reset-ollama-overrides.api';
import { updateOllamaOverrides } from '@/api/update-ollama-overrides.api';
import { TOAST_KEY_SEARCH_ENGINES_REDUNDANT } from '@/composables/toast-keys.constant';
import { useToast } from '@/composables/use-toast/use-toast';
import { i18n } from '@/i18n/i18n';
import type {
  OllamaOverridesPatch,
  ServerOllamaConnectionConfig,
} from '@/types/ollama-connection-config.model';
import { getPersistentSocketSessionId } from '@/utils/get-persistent-socket-session-id/get-persistent-socket-session-id.helper';

import { clampSettingsResults } from '../helpers/clamp-settings-results.helper';
import type {
  ConfigSectionKey,
  ProviderConfig,
  ProviderKey,
  ProviderOverridesSnapshot,
} from '../settings-config.model';

const SESSION_ID = getPersistentSocketSessionId();
const OTHER_SEARCH_ENGINE: Partial<Record<ProviderKey, ProviderKey>> = {
  serper: 'brightData',
  brightData: 'serper',
};

interface SettingsConfigSurface {
  /** Current provider configuration, or null before the first successful load. */
  config: Ref<ProviderOverridesSnapshot | null>;
  /** Whether provider configuration is currently loading. */
  isLoading: Ref<boolean>;
  /** Whether the latest configuration load failed. */
  hasError: Ref<boolean>;
  /** Reloads provider configuration and session-scoped overrides. */
  refreshConfig: () => Promise<void>;
  /** Resets one provider to its environment-owned defaults. */
  resetProvider: (provider: ConfigSectionKey) => Promise<void>;
  /** Persists one provider configuration value. */
  patchConfig: (
    provider: string,
    path: string,
    value: unknown,
  ) => Promise<void>;
  /** Toggles a provider and returns its persistence request when configured. */
  toggleProviderEnabled: (provider: ProviderKey) => Promise<void> | undefined;
  /** Toggles one endpoint owned by a provider. */
  toggleEndpoint: (provider: ProviderKey, name: string) => void;
  /** Clamps and persists an endpoint's requested result count. */
  updateEndpointResults: (
    provider: ProviderKey,
    name: string,
    rawValue: string,
    maxResults?: number,
  ) => void;
  /** Saves a provider API key and reports whether the update succeeded. */
  updateApiKey: (provider: ProviderKey, apiKey: string) => Promise<boolean>;
}

/**
 * Deliberate module singleton: Integrations, Layouts, and System must share
 * session-scoped patches and their write ordering across per-caller snapshots.
 * Every refresh replaces this object from the server-owned session config.
 */
let sessionOverrides: Record<string, Record<string, unknown>> = {};

async function loadSessionOverrides(): Promise<
  Record<string, Record<string, unknown>>
> {
  try {
    const config = await fetchConfig(SESSION_ID);
    const overrides = config?.providerOverrides ?? {};
    return overrides as Record<string, Record<string, unknown>>;
  } catch {
    return {};
  }
}

function mergeSessionOverrides(
  snapshot: ProviderOverridesSnapshot,
): ProviderOverridesSnapshot {
  const result: ProviderOverridesSnapshot = { ...snapshot };
  for (const [provider, values] of Object.entries(sessionOverrides)) {
    // Ollama is globally owned by its dedicated server API. Legacy session
    // entries must not mask synchronization failures or the persisted flag.
    if (provider === 'ollama') continue;
    const target = result[
      provider as keyof ProviderOverridesSnapshot
    ] as unknown as Record<string, unknown> | undefined;
    if (!target) continue;
    for (const [key, val] of Object.entries(values)) {
      if (!(key in target)) continue;
      // A blank Obsidian URL is not a meaningful override: retain the
      // server-provided default. Custom local/remote URLs still win.
      if (
        provider === 'obsidian' &&
        key === 'baseUrl' &&
        typeof val === 'string' &&
        !val.trim() &&
        typeof target.baseUrl === 'string' &&
        target.baseUrl.trim()
      ) {
        continue;
      }
      target[key] = val;
    }
  }
  return result;
}

function saveSessionOverrides(patch: Record<string, Record<string, unknown>>) {
  for (const [provider, values] of Object.entries(patch)) {
    if (!sessionOverrides[provider]) sessionOverrides[provider] = {};
    for (const [key, val] of Object.entries(values)) {
      if (key === 'apiKey' || key === 'caCertificate') continue;
      sessionOverrides[provider][key] = val;
    }
  }
}

function clearSessionOverrides(provider: string) {
  delete sessionOverrides[provider];
}

async function persistSessionOverrides() {
  await saveConfig(SESSION_ID, { providerOverrides: sessionOverrides });
}

function applyFrontendDefaults(
  snapshot: Omit<ProviderOverridesSnapshot, 'ollama'>,
  ollama: ServerOllamaConnectionConfig,
): ProviderOverridesSnapshot {
  return {
    serper: { ...snapshot.serper, enabled: snapshot.serper.enabled ?? false },
    brightData: {
      ...snapshot.brightData,
      enabled: snapshot.brightData.enabled ?? false,
    },
    youtube: {
      ...snapshot.youtube,
      enabled: snapshot.youtube?.enabled ?? false,
    },
    eodhd: {
      ...snapshot.eodhd,
      enabled: snapshot.eodhd?.enabled ?? false,
    },
    obsidian: {
      enabled: snapshot.obsidian?.enabled ?? false,
      baseUrl: snapshot.obsidian?.baseUrl ?? '',
      apiKey: snapshot.obsidian?.apiKey,
      caCertificate: snapshot.obsidian?.caCertificate,
      vaultFolder: snapshot.obsidian?.vaultFolder ?? 'tripleF',
      requestTimeoutMs: snapshot.obsidian?.requestTimeoutMs ?? 5000,
    },
    sources: {
      preferred: snapshot.sources?.preferred ?? [],
      blocked: snapshot.sources?.blocked ?? [],
      imageTaskReferenceCount: snapshot.sources?.imageTaskReferenceCount ?? 6,
    },
    ollama: {
      host: ollama?.host ?? '',
      apiKey: ollama?.apiKey,
      shareWithMemory: ollama?.shareWithMemory ?? true,
      warmUpModels: ollama?.warmUpModels ?? ollama?.shareWithMemory ?? true,
    },
  };
}

export function useSettingsConfig(): SettingsConfigSurface {
  const toast = useToast();

  const config = ref<ProviderOverridesSnapshot | null>(null);
  const isLoading = ref(true);
  const hasError = ref(false);

  async function refreshConfig(): Promise<void> {
    isLoading.value = true;
    hasError.value = false;
    try {
      const [res, ollama, overrides] = await Promise.all([
        fetch(getApiUrl('/api/v1/provider-overrides')),
        fetchOllamaOverrides(),
        loadSessionOverrides(),
      ]);
      sessionOverrides = overrides;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const snapshot = applyFrontendDefaults(
        (await res.json()) as Omit<ProviderOverridesSnapshot, 'ollama'>,
        ollama,
      );
      config.value = mergeSessionOverrides(snapshot);
    } catch {
      hasError.value = true;
      toast.error(i18n.global.t('toast.failedLoadConfig'));
    } finally {
      isLoading.value = false;
    }
  }

  /**
   * Reset one provider to its env defaults: clears the session-persisted
   * overrides first (so a later refresh does not re-merge them), then asks
   * the server to drop its global overrides and refreshes from the masked
   * config it returns.
   */
  async function resetProvider(provider: ConfigSectionKey): Promise<void> {
    clearSessionOverrides(provider);
    await persistSessionOverrides();
    try {
      if (provider === 'ollama') {
        await resetOllamaOverrides();
      } else {
        const response = await fetch(
          `${getApiUrl('/api/v1/provider-overrides')}/${provider}`,
          { method: 'DELETE' },
        );
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
      }
    } catch {
      toast.error(i18n.global.t('toast.failedResetProviderConfig'));
    }
    await refreshConfig();
  }

  async function patchConfig(
    provider: string,
    path: string,
    value: unknown,
  ): Promise<void> {
    const patch = { [provider]: { [path]: value } };
    if (provider === 'ollama') {
      await updateOllamaOverrides({
        [path]: value,
      } as OllamaOverridesPatch);
      await refreshConfig();
      return;
    }
    saveSessionOverrides(patch);
    await Promise.all([
      fetch(getApiUrl('/api/v1/provider-overrides'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      }),
      persistSessionOverrides(),
    ]);
  }

  /**
   * Save a new API key for a provider. The key is never persisted to
   * localStorage and the server answers with the masked form only, so we
   * refresh the config to display the mask after saving.
   */
  async function updateApiKey(
    provider: ProviderKey,
    apiKey: string,
  ): Promise<boolean> {
    try {
      if (provider === 'ollama') {
        await updateOllamaOverrides({ apiKey });
      } else {
        const res = await fetch(getApiUrl('/api/v1/provider-overrides'), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ [provider]: { apiKey } }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      }
      await refreshConfig();
      toast.success(i18n.global.t('toast.apiKeySaved'));
      return true;
    } catch {
      toast.error(i18n.global.t('toast.failedSaveApiKey'));
      return false;
    }
  }

  /**
   * Search engines that share the same underlying Google index. Enabling the
   * second one while the first is already on is allowed but likely redundant
   * (and double the cost) — warn the user, who can still keep both and assign
   * specific tools to each engine.
   */
  function warnOnBothEnginesEnabled(
    provider: ProviderKey,
    next: boolean,
  ): void {
    if (!next) return;
    const other = OTHER_SEARCH_ENGINE[provider];
    if (!other) return;
    const otherEngine = config.value?.[other] as
      { enabled?: boolean } | undefined;
    if (otherEngine?.enabled) {
      toast.warning(i18n.global.t('toast.serperBrightDataRedundant'), {
        key: TOAST_KEY_SEARCH_ENGINES_REDUNDANT,
      });
    }
  }

  function toggleProviderEnabled(
    provider: ProviderKey,
  ): Promise<void> | undefined {
    if (!config.value) return;
    const providerConfig = config.value[provider] as ProviderConfig & {
      enabled: boolean;
    };
    const next = !providerConfig.enabled;
    providerConfig.enabled = next;
    const saving = patchConfig(provider, 'enabled', next);
    warnOnBothEnginesEnabled(provider, next);
    return saving;
  }

  function toggleEndpoint(provider: ProviderKey, name: string): void {
    if (!config.value) return;
    const providerConfig = config.value[provider] as Record<string, unknown>;
    const endpoint = providerConfig[name] as { enabled: boolean } | undefined;
    if (!endpoint || !('enabled' in endpoint)) return;
    const next = !endpoint.enabled;
    endpoint.enabled = next;
    patchConfig(provider, name, { ...endpoint, enabled: next });
  }

  function updateEndpointResults(
    provider: ProviderKey,
    name: string,
    rawValue: string,
    maxResults = 200,
  ): void {
    if (!config.value) return;
    const providerConfig = config.value[provider] as Record<string, unknown>;
    const endpoint = providerConfig[name] as
      { enabled: boolean; results: number } | undefined;
    if (!endpoint || !('results' in endpoint)) return;
    const next = clampSettingsResults(Number(rawValue), maxResults);
    endpoint.results = next;
    patchConfig(provider, name, { ...endpoint, results: next });
  }

  // Load on mount only when consumed inside a component; bare callers
  // (tests, stores) drive refreshConfig() explicitly.
  if (getCurrentInstance()) onMounted(refreshConfig);

  return {
    config,
    isLoading,
    hasError,
    refreshConfig,
    resetProvider,
    patchConfig,
    toggleProviderEnabled,
    toggleEndpoint,
    updateEndpointResults,
    updateApiKey,
  };
}
