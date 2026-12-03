import { computed, onMounted, ref } from 'vue';

import { fetchMemoryModels } from '@/api/fetch-memory-models.api';
import { fetchMemoryOllamaOverrides } from '@/api/fetch-memory-ollama-overrides.api';
import { fetchOllamaOverrides } from '@/api/fetch-ollama-overrides.api';
import { resetMemoryOllamaOverrides } from '@/api/reset-memory-ollama-overrides.api';
import { updateMemoryOllamaOverrides } from '@/api/update-memory-ollama-overrides.api';
import { useToast } from '@/composables/use-toast/use-toast';
import { i18n } from '@/i18n/i18n';
import { selectPickerModels } from '@/stores/models/helpers/select-picker-models.helper';
import type { OllamaConnectionConfig } from '@/types/ollama-connection-config.model';
import type { OllamaModel } from '@/types/ollama-model.model';

import { useApiKeyForm } from '../../composables/use-api-key-form';
import { useHostForm } from '../../composables/use-host-form';
import type { MemoryOllamaConnectionSurface } from './use-memory-ollama-connection.types';

/**
 * Memory-owned Ollama connection, warm-up preference, and model catalog. Independent writes go
 * directly to the memory app; the server is read only for the persisted
 * sharing flag that disables those writes.
 */
export function useMemoryOllamaConnection(): MemoryOllamaConnectionSurface {
  const toast = useToast();
  const config = ref<OllamaConnectionConfig>({
    host: '',
    warmUpModels: false,
  });
  const models = ref<OllamaModel[]>([]);
  const isLoading = ref(true);
  const isShared = ref(false);
  const isWarmUpSaving = ref(false);
  const modelsLoading = ref(true);
  const modelsError = ref(false);

  const maskedApiKey = computed(() => config.value.apiKey ?? '');
  const host = computed(() => config.value.host);
  const warmModelOnSelect = computed(() => config.value.warmUpModels ?? false);
  const isWarmUpDisabled = computed(
    () => isLoading.value || isWarmUpSaving.value || isShared.value,
  );
  const localModels = computed(() => selectPickerModels(models.value, 'local'));
  const cloudModels = computed(() => selectPickerModels(models.value, 'cloud'));

  async function loadConnection(): Promise<void> {
    isLoading.value = true;
    try {
      const [memory, server] = await Promise.all([
        fetchMemoryOllamaOverrides(),
        fetchOllamaOverrides(),
      ]);
      config.value = memory;
      isShared.value = server.shareWithMemory;
    } catch {
      toast.error(i18n.global.t('toast.failedLoadConfig'));
    } finally {
      isLoading.value = false;
    }
  }

  async function loadModels(notifyOnError = false): Promise<void> {
    modelsLoading.value = true;
    modelsError.value = false;
    try {
      const catalog = await fetchMemoryModels();
      models.value = catalog.models;
    } catch {
      models.value = [];
      modelsError.value = true;
      if (notifyOnError) {
        toast.error(i18n.global.t('toast.failedLoadModels'));
      }
    } finally {
      modelsLoading.value = false;
    }
  }

  async function saveHost(value: string): Promise<void> {
    if (isShared.value) return;
    try {
      config.value = await updateMemoryOllamaOverrides({ host: value });
      await loadModels(true);
    } catch {
      toast.error(i18n.global.t('toast.failedSaveOllamaHost'));
      await loadConnection();
    }
  }

  async function saveApiKey(apiKey: string): Promise<boolean> {
    if (isShared.value) return false;
    try {
      config.value = await updateMemoryOllamaOverrides({ apiKey });
      toast.success(i18n.global.t('toast.apiKeySaved'));
      await loadModels(true);
      return true;
    } catch {
      toast.error(i18n.global.t('toast.failedSaveApiKey'));
      await loadConnection();
      return false;
    }
  }

  async function resetConnection(): Promise<void> {
    if (isShared.value) return;
    try {
      config.value = await resetMemoryOllamaOverrides();
      await loadModels(true);
    } catch {
      toast.error(i18n.global.t('toast.failedResetProviderConfig'));
      await loadConnection();
    }
  }

  async function toggleWarmModelOnSelect(): Promise<void> {
    if (isWarmUpDisabled.value) return;
    isWarmUpSaving.value = true;
    try {
      config.value = await updateMemoryOllamaOverrides({
        warmUpModels: !warmModelOnSelect.value,
      });
    } catch {
      toast.error(i18n.global.t('toast.failedSaveOllamaWarmUp'));
      await loadConnection();
    } finally {
      isWarmUpSaving.value = false;
    }
  }

  const apiKeyForm = useApiKeyForm(saveApiKey, maskedApiKey);
  const hostForm = useHostForm(saveHost, host);

  onMounted(() => {
    void loadConnection();
    void loadModels();
  });

  return {
    isLoading,
    isShared,
    warmModelOnSelect,
    isWarmUpDisabled,
    modelsLoading,
    modelsError,
    localModels,
    cloudModels,
    apiKeyForm,
    hostForm,
    resetConnection,
    toggleWarmModelOnSelect,
  };
}
