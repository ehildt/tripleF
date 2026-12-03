import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

import { useOllamaConnection } from './use-ollama-connection';

const settingsState = {
  updateApiKey: vi.fn(),
  patchConfig: vi.fn(),
  resetProvider: vi.fn(),
  refreshConfig: vi.fn(),
};
const modelCatalog = vi.hoisted(() => ({ fetchModels: vi.fn() }));
const memoryApi = vi.hoisted(() => ({
  fetchConfig: vi.fn(),
  updateConfig: vi.fn(),
  resetConfig: vi.fn(),
}));
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
const settingsConfig = ref({
  ollama: {
    apiKey: 'abcd****wxyz',
    host: 'https://ollama',
    shareWithMemory: false,
    warmUpModels: false,
  },
});

vi.mock('@/components/app/composables/use-model-catalog', () => ({
  useModelCatalog: () => modelCatalog,
}));
vi.mock('@/api/fetch-memory-ollama-overrides.api', () => ({
  fetchMemoryOllamaOverrides: memoryApi.fetchConfig,
}));
vi.mock('@/api/update-memory-ollama-overrides.api', () => ({
  updateMemoryOllamaOverrides: memoryApi.updateConfig,
}));
vi.mock('@/api/reset-memory-ollama-overrides.api', () => ({
  resetMemoryOllamaOverrides: memoryApi.resetConfig,
}));
vi.mock('@/composables/use-toast/use-toast', () => ({
  useToast: () => toast,
}));
vi.mock('../../composables/use-settings-config', () => ({
  useSettingsConfig: () => ({
    config: settingsConfig,
    isLoading: ref(false),
    hasError: ref(false),
    refreshConfig: settingsState.refreshConfig,
    resetProvider: settingsState.resetProvider,
    patchConfig: settingsState.patchConfig,
    updateApiKey: settingsState.updateApiKey,
  }),
}));

describe('useOllamaConnection', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    settingsConfig.value = {
      ollama: {
        apiKey: 'abcd****wxyz',
        host: 'https://ollama',
        shareWithMemory: false,
        warmUpModels: false,
      },
    };
    modelCatalog.fetchModels.mockResolvedValue(undefined);
    settingsState.patchConfig.mockResolvedValue(undefined);
    memoryApi.fetchConfig.mockResolvedValue({
      host: 'https://memory',
      apiKey: '****************',
      warmUpModels: false,
    });
    memoryApi.updateConfig.mockImplementation(async (patch) => ({
      host: patch.host ?? 'https://memory',
      apiKey: '****************',
      warmUpModels: patch.warmUpModels ?? false,
    }));
    memoryApi.resetConfig.mockResolvedValue({
      host: 'https://memory-default',
      warmUpModels: false,
    });
  });

  it('syncs the server drafts from the masked config', async () => {
    const { serverApiKeyForm, serverHostForm } = useOllamaConnection();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(serverApiKeyForm.draft.value).toBe('abcd****wxyz');
    expect(serverHostForm.draft.value).toBe('https://ollama');
  });

  it('saves the server API key and refetches the models on success', async () => {
    settingsState.updateApiKey.mockResolvedValue(true);
    const { serverApiKeyForm } = useOllamaConnection();
    serverApiKeyForm.draft.value = 'new-secret-key';
    await serverApiKeyForm.submit();

    expect(settingsState.updateApiKey).toHaveBeenCalledWith(
      'ollama',
      'new-secret-key',
    );
    expect(modelCatalog.fetchModels).toHaveBeenCalledTimes(1);
    expect(memoryApi.fetchConfig).not.toHaveBeenCalled();
  });

  it('does not refetch the models when the key save fails', async () => {
    settingsState.updateApiKey.mockResolvedValue(false);
    const { serverApiKeyForm } = useOllamaConnection();
    serverApiKeyForm.draft.value = 'new-secret-key';
    await serverApiKeyForm.submit();

    expect(modelCatalog.fetchModels).not.toHaveBeenCalled();
  });

  it('saves the host and refetches the models', async () => {
    const { serverHostForm } = useOllamaConnection();
    serverHostForm.draft.value = 'https://ollama.com/api';
    await serverHostForm.submit();

    expect(settingsState.patchConfig).toHaveBeenCalledWith(
      'ollama',
      'host',
      'https://ollama.com/api',
    );
    expect(modelCatalog.fetchModels).toHaveBeenCalledTimes(1);
    expect(memoryApi.fetchConfig).not.toHaveBeenCalled();
  });

  it('refreshes the masked memory config after a shared server edit', async () => {
    settingsConfig.value.ollama.shareWithMemory = true;
    const { serverHostForm } = useOllamaConnection();
    serverHostForm.draft.value = 'https://ollama.com/api';

    await serverHostForm.submit();

    expect(memoryApi.fetchConfig).toHaveBeenCalledTimes(1);
    expect(modelCatalog.fetchModels).toHaveBeenCalledTimes(1);
  });

  it('persists sharing and reloads the resulting memory connection', async () => {
    const { toggleShareWithMemory } = useOllamaConnection();

    await toggleShareWithMemory();

    expect(settingsState.patchConfig).toHaveBeenCalledWith(
      'ollama',
      'shareWithMemory',
      true,
    );
    expect(memoryApi.fetchConfig).toHaveBeenCalledTimes(1);
  });

  it('reports a sharing failure and restores the server settings', async () => {
    settingsState.patchConfig.mockRejectedValueOnce(
      new Error('memory offline'),
    );
    const { toggleShareWithMemory } = useOllamaConnection();

    await toggleShareWithMemory();

    expect(toast.error).toHaveBeenCalledWith(
      expect.stringContaining('Memory may be unreachable'),
    );
    expect(settingsState.refreshConfig).toHaveBeenCalledTimes(1);
    expect(memoryApi.fetchConfig).not.toHaveBeenCalled();
  });

  it('persists server warm-up and reloads Memory while shared', async () => {
    settingsConfig.value.ollama.shareWithMemory = true;
    const { toggleWarmModelOnSelect } = useOllamaConnection();

    await toggleWarmModelOnSelect();

    expect(settingsState.patchConfig).toHaveBeenCalledWith(
      'ollama',
      'warmUpModels',
      true,
    );
    expect(memoryApi.fetchConfig).toHaveBeenCalledTimes(1);
  });

  it('writes independent Memory warm-up directly to the memory app', async () => {
    const { toggleMemoryWarmUp } = useOllamaConnection();

    await toggleMemoryWarmUp();

    expect(memoryApi.updateConfig).toHaveBeenCalledWith({
      warmUpModels: true,
    });
  });

  it('writes an independent memory host without touching server models', async () => {
    const { memoryHostForm } = useOllamaConnection();
    memoryHostForm.draft.value = 'https://other-memory/api';

    await memoryHostForm.submit();

    expect(memoryApi.updateConfig).toHaveBeenCalledWith({
      host: 'https://other-memory/api',
    });
    expect(modelCatalog.fetchModels).not.toHaveBeenCalled();
  });

  it('blocks independent memory edits while sharing is active', async () => {
    settingsConfig.value.ollama.shareWithMemory = true;
    const {
      memoryHostForm,
      memoryApiKeyForm,
      resetMemoryConnection,
      toggleMemoryWarmUp,
    } = useOllamaConnection();
    memoryHostForm.draft.value = 'https://other-memory/api';
    memoryApiKeyForm.draft.value = 'new-secret';

    await memoryHostForm.submit();
    await memoryApiKeyForm.submit();
    await resetMemoryConnection();
    await toggleMemoryWarmUp();

    expect(memoryApi.updateConfig).not.toHaveBeenCalled();
    expect(memoryApi.resetConfig).not.toHaveBeenCalled();
  });

  it('resets the server and refreshes memory when sharing is active', async () => {
    settingsConfig.value.ollama.shareWithMemory = true;
    const { resetServerConnection } = useOllamaConnection();

    await resetServerConnection();

    expect(settingsState.resetProvider).toHaveBeenCalledWith('ollama');
    expect(memoryApi.fetchConfig).toHaveBeenCalledTimes(1);
    expect(modelCatalog.fetchModels).toHaveBeenCalledTimes(1);
  });
});
