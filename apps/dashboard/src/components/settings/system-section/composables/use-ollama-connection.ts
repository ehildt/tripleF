import { computed, getCurrentInstance, onMounted, ref } from 'vue';

import { fetchMemoryOllamaOverrides } from '@/api/fetch-memory-ollama-overrides.api';
import { resetMemoryOllamaOverrides } from '@/api/reset-memory-ollama-overrides.api';
import { updateMemoryOllamaOverrides } from '@/api/update-memory-ollama-overrides.api';
import { useModelCatalog } from '@/components/app/composables/use-model-catalog';
import { useToast } from '@/composables/use-toast/use-toast';
import { i18n } from '@/i18n/i18n';
import type { OllamaConnectionConfig } from '@/types/ollama-connection-config.model';

import { useApiKeyForm } from '../../composables/use-api-key-form';
import { useHostForm } from '../../composables/use-host-form';
import { useSettingsConfig } from '../../composables/use-settings-config';
import type { OllamaConnectionSurface } from './use-ollama-connection.types';

/**
 * Own the System tab's server and memory Ollama connections. Server edits are
 * persisted through the server settings surface; memory edits stay on the
 * memory API while independent. After a shared server write, the masked memory
 * state is refreshed from the memory app rather than inferred in the browser.
 */
export function useOllamaConnection(): OllamaConnectionSurface {
  const settings = useSettingsConfig();
  const { config, refreshConfig, resetProvider, patchConfig, updateApiKey } =
    settings;
  const modelCatalog = useModelCatalog();
  const toast = useToast();

  const memoryConfig = ref<OllamaConnectionConfig>({
    host: '',
    warmUpModels: false,
  });
  const isMemoryLoading = ref(true);
  const isPreferenceSaving = ref(false);
  const isMemoryWarmUpSaving = ref(false);

  const maskedOllamaApiKey = computed(() => config.value?.ollama.apiKey ?? '');
  const ollamaHost = computed(() => config.value?.ollama.host ?? '');
  const shareWithMemory = computed(
    () => config.value?.ollama.shareWithMemory ?? true,
  );
  const warmModelOnSelect = computed(
    () =>
      config.value?.ollama.warmUpModels ??
      config.value?.ollama.shareWithMemory ??
      true,
  );
  const memoryWarmModelOnSelect = computed(
    () => memoryConfig.value.warmUpModels ?? false,
  );
  const areServerPreferencesDisabled = computed(
    () => settings.isLoading.value || isPreferenceSaving.value || !config.value,
  );
  const isMemoryWarmUpDisabled = computed(
    () =>
      isMemoryLoading.value ||
      isMemoryWarmUpSaving.value ||
      shareWithMemory.value,
  );
  const maskedMemoryApiKey = computed(() => memoryConfig.value.apiKey ?? '');
  const memoryHost = computed(() => memoryConfig.value.host);

  async function refreshMemoryConnection(): Promise<void> {
    isMemoryLoading.value = true;
    try {
      memoryConfig.value = await fetchMemoryOllamaOverrides();
    } catch {
      toast.error(i18n.global.t('toast.failedLoadConfig'));
    } finally {
      isMemoryLoading.value = false;
    }
  }

  async function refreshSharedMemory(): Promise<void> {
    if (shareWithMemory.value) await refreshMemoryConnection();
  }

  async function saveOllamaApiKey(apiKey: string): Promise<boolean> {
    const saved = await updateApiKey('ollama', apiKey);
    if (saved) {
      await refreshSharedMemory();
      await modelCatalog.fetchModels();
    }
    return saved;
  }

  async function saveOllamaHost(host: string): Promise<void> {
    try {
      await patchConfig('ollama', 'host', host);
      await refreshSharedMemory();
      await modelCatalog.fetchModels();
    } catch {
      toast.error(i18n.global.t('toast.failedSaveOllamaHost'));
      await refreshConfig();
    }
  }

  async function resetServerConnection(): Promise<void> {
    await resetProvider('ollama');
    await refreshSharedMemory();
    await modelCatalog.fetchModels();
  }

  async function saveMemoryHost(host: string): Promise<void> {
    if (shareWithMemory.value) return;
    try {
      memoryConfig.value = await updateMemoryOllamaOverrides({ host });
    } catch {
      toast.error(i18n.global.t('toast.failedSaveOllamaHost'));
      await refreshMemoryConnection();
    }
  }

  async function saveMemoryApiKey(apiKey: string): Promise<boolean> {
    if (shareWithMemory.value) return false;
    try {
      memoryConfig.value = await updateMemoryOllamaOverrides({ apiKey });
      toast.success(i18n.global.t('toast.apiKeySaved'));
      return true;
    } catch {
      toast.error(i18n.global.t('toast.failedSaveApiKey'));
      await refreshMemoryConnection();
      return false;
    }
  }

  async function resetMemoryConnection(): Promise<void> {
    if (shareWithMemory.value) return;
    try {
      memoryConfig.value = await resetMemoryOllamaOverrides();
    } catch {
      toast.error(i18n.global.t('toast.failedResetProviderConfig'));
      await refreshMemoryConnection();
    }
  }

  async function toggleShareWithMemory(): Promise<void> {
    if (!config.value || isPreferenceSaving.value) return;
    isPreferenceSaving.value = true;
    try {
      await patchConfig('ollama', 'shareWithMemory', !shareWithMemory.value);
      await refreshMemoryConnection();
    } catch {
      toast.error(i18n.global.t('toast.failedSaveOllamaSharing'));
      await refreshConfig();
    } finally {
      isPreferenceSaving.value = false;
    }
  }

  async function toggleWarmModelOnSelect(): Promise<void> {
    if (!config.value || isPreferenceSaving.value) return;
    isPreferenceSaving.value = true;
    try {
      await patchConfig('ollama', 'warmUpModels', !warmModelOnSelect.value);
      await refreshSharedMemory();
    } catch {
      toast.error(i18n.global.t('toast.failedSaveOllamaWarmUp'));
      await refreshConfig();
    } finally {
      isPreferenceSaving.value = false;
    }
  }

  async function toggleMemoryWarmUp(): Promise<void> {
    if (shareWithMemory.value || isMemoryWarmUpSaving.value) return;
    isMemoryWarmUpSaving.value = true;
    try {
      memoryConfig.value = await updateMemoryOllamaOverrides({
        warmUpModels: !memoryWarmModelOnSelect.value,
      });
    } catch {
      toast.error(i18n.global.t('toast.failedSaveOllamaWarmUp'));
      await refreshMemoryConnection();
    } finally {
      isMemoryWarmUpSaving.value = false;
    }
  }

  const serverApiKeyForm = useApiKeyForm(saveOllamaApiKey, maskedOllamaApiKey);
  const serverHostForm = useHostForm(saveOllamaHost, ollamaHost);
  const memoryApiKeyForm = useApiKeyForm(saveMemoryApiKey, maskedMemoryApiKey);
  const memoryHostForm = useHostForm(saveMemoryHost, memoryHost);

  if (getCurrentInstance()) {
    onMounted(() => {
      void refreshMemoryConnection();
    });
  }

  return {
    settings,
    isMemoryLoading,
    areServerPreferencesDisabled,
    isMemoryWarmUpDisabled,
    shareWithMemory,
    warmModelOnSelect,
    memoryWarmModelOnSelect,
    serverApiKeyForm,
    serverHostForm,
    memoryApiKeyForm,
    memoryHostForm,
    resetServerConnection,
    resetMemoryConnection,
    toggleShareWithMemory,
    toggleWarmModelOnSelect,
    toggleMemoryWarmUp,
  };
}
