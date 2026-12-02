import { computed, ref } from 'vue';

import { getApiUrl } from '@/api/api-url';
import { fetchObsidianStatus } from '@/api/obsidian.api';
import type {
  ObsidianIntegrationConfig,
  ObsidianStatusSnapshot,
} from '@/api/obsidian.api.types';
import { TOAST_KEY_OBSIDIAN_OUTAGE } from '@/composables/toast-keys.constant';
import { useToast } from '@/composables/use-toast/use-toast';
import { i18n } from '@/i18n/i18n';

import type { ObsidianAvailabilitySurface } from './use-obsidian-availability.types';

/** Provider-overrides response fields consumed by this availability workflow. */
interface ProviderOverridesResponse {
  /** Obsidian integration settings, absent when the integration is not configured. */
  obsidian?: ObsidianIntegrationConfig;
}

const config = ref<ObsidianIntegrationConfig | null>(null);
const status = ref<ObsidianStatusSnapshot | null>(null);
const isLoaded = ref(false);
let refreshInFlight: Promise<void> | undefined;
let statusInFlight: Promise<void> | undefined;
let pollTimer: ReturnType<typeof setInterval> | undefined;
let focusHandler: (() => void) | undefined;
let outageLatched = false;

function isComplete(value: ObsidianIntegrationConfig | null): boolean {
  return !!(value?.enabled && value.baseUrl.trim() && value.apiKey);
}

/**
 * Shared local/remote Obsidian availability, polling, and outage warning.
 * State is an intentional singleton shared by settings and chat; affected specs
 * reset modules between cases so no polling or outage state leaks across tests.
 */
export function useObsidianAvailability(): ObsidianAvailabilitySurface {
  const toast = useToast();
  const hasIntegration = computed(
    () =>
      !!config.value &&
      (config.value.enabled ||
        !!config.value.baseUrl.trim() ||
        !!config.value.apiKey),
  );

  function applyStatus(next: ObsidianStatusSnapshot) {
    status.value = next;
    if (
      next.state === 'ready' ||
      next.state === 'disabled' ||
      next.state === 'unconfigured'
    ) {
      outageLatched = false;
      return;
    }
    if (outageLatched) return;
    outageLatched = true;
    const messageKey = {
      unreachable: 'toast.obsidianUnreachable',
      unauthorized: 'toast.obsidianUnauthorized',
      tls_error: 'toast.obsidianTlsError',
      unsupported: 'toast.obsidianUnsupported',
      invalid_response: 'toast.obsidianInvalidResponse',
    }[next.state];
    toast.warning(i18n.global.t(messageKey), {
      key: TOAST_KEY_OBSIDIAN_OUTAGE,
    });
  }

  function checkStatus(force: boolean): Promise<void> {
    if (statusInFlight) return statusInFlight;
    statusInFlight = runStatusCheck(force);
    return statusInFlight;
  }

  async function runStatusCheck(force: boolean): Promise<void> {
    try {
      applyStatus(await fetchObsidianStatus(force));
    } catch {
      applyStatus({
        state: 'unreachable',
        checkedAt: new Date().toISOString(),
      });
    } finally {
      statusInFlight = undefined;
    }
  }

  function refresh(force = false): Promise<void> {
    if (refreshInFlight) return refreshInFlight;
    refreshInFlight = runRefresh(force);
    return refreshInFlight;
  }

  async function runRefresh(force: boolean): Promise<void> {
    try {
      const response = await fetch(getApiUrl('/api/v1/provider-overrides'));
      if (!response.ok) throw new Error('Provider configuration unavailable');
      const snapshot = (await response.json()) as ProviderOverridesResponse;
      config.value = snapshot.obsidian ?? null;
      isLoaded.value = true;
      if (!isComplete(config.value)) {
        status.value = null;
        outageLatched = false;
        stopPolling();
        return;
      }
      await checkStatus(force);
    } catch {
      isLoaded.value = true;
      if (isComplete(config.value)) {
        applyStatus({
          state: 'unreachable',
          checkedAt: new Date().toISOString(),
        });
      }
    } finally {
      refreshInFlight = undefined;
    }
  }

  function startPolling() {
    if (pollTimer || typeof window === 'undefined') return;
    focusHandler = () => void refresh();
    window.addEventListener('focus', focusHandler);
    pollTimer = setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, 30_000);
    void refresh();
  }

  function stopPolling() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = undefined;
    if (focusHandler && typeof window !== 'undefined') {
      window.removeEventListener('focus', focusHandler);
    }
    focusHandler = undefined;
  }

  return {
    config,
    status,
    isLoaded,
    hasIntegration,
    refresh,
    startPolling,
    stopPolling,
  };
}
