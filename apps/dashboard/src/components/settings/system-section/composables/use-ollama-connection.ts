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
 * Own the System tab's independent server and Memory Ollama connections.
 * Server edits use the server settings surface; Memory edits call Memory
 * directly. Neither application copies configuration to the other.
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
  const isServerWarmUpSaving = ref(false);
  const isMemoryWarmUpSaving = ref(false);

  const maskedOllamaApiKey = computed(() => config.value?.ollama.apiKey ?? '');
  const ollamaHost = computed(() => config.value?.ollama.host ?? '');
  const warmModelOnSelect = computed(
    () => config.value?.ollama.warmUpModels ?? true,
  );
  const memoryWarmModelOnSelect = computed(
    () => memoryConfig.value.warmUpModels ?? false,
  );
  const isServerWarmUpDisabled = computed(
    () =>
      settings.isLoading.value || isServerWarmUpSaving.value || !config.value,
  );
  const isMemoryWarmUpDisabled = computed(
    () => isMemoryLoading.value || isMemoryWarmUpSaving.value,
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

  async function saveOllamaApiKey(apiKey: string): Promise<boolean> {
    const saved = await updateApiKey('ollama', apiKey);
    if (saved) await modelCatalog.fetchModels();
    return saved;
  }

  async function saveOllamaHost(host: string): Promise<void> {
    try {
      await patchConfig('ollama', 'host', host);
      await modelCatalog.fetchModels();
    } catch {
      toast.error(i18n.global.t('toast.failedSaveOllamaHost'));
      await refreshConfig();
    }
  }

  async function resetServerConnection(): Promise<void> {
    await resetProvider('ollama');
    await modelCatalog.fetchModels();
  }

  async function saveMemoryHost(host: string): Promise<void> {
    try {
      memoryConfig.value = await updateMemoryOllamaOverrides({ host });
    } catch {
      toast.error(i18n.global.t('toast.failedSaveOllamaHost'));
      await refreshMemoryConnection();
    }
  }

  async function saveMemoryApiKey(apiKey: string): Promise<boolean> {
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
    try {
      memoryConfig.value = await resetMemoryOllamaOverrides();
    } catch {
      toast.error(i18n.global.t('toast.failedResetProviderConfig'));
      await refreshMemoryConnection();
    }
  }

  async function toggleWarmModelOnSelect(): Promise<void> {
    if (!config.value || isServerWarmUpSaving.value) return;
    isServerWarmUpSaving.value = true;
    try {
      await patchConfig('ollama', 'warmUpModels', !warmModelOnSelect.value);
    } catch {
      toast.error(i18n.global.t('toast.failedSaveOllamaWarmUp'));
      await refreshConfig();
    } finally {
      isServerWarmUpSaving.value = false;
    }
  }

  async function toggleMemoryWarmUp(): Promise<void> {
    if (isMemoryWarmUpSaving.value) return;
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
    isServerWarmUpDisabled,
    isMemoryWarmUpDisabled,
    warmModelOnSelect,
    memoryWarmModelOnSelect,
    serverApiKeyForm,
    serverHostForm,
    memoryApiKeyForm,
    memoryHostForm,
    resetServerConnection,
    resetMemoryConnection,
    toggleWarmModelOnSelect,
    toggleMemoryWarmUp,
  };
}
