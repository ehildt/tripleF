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

  it('saves the server API key without writing to Memory', async () => {
    settingsState.updateApiKey.mockResolvedValue(true);
    const { serverApiKeyForm } = useOllamaConnection();
    serverApiKeyForm.draft.value = 'new-secret-key';

    await serverApiKeyForm.submit();

    expect(settingsState.updateApiKey).toHaveBeenCalledWith(
      'ollama',
      'new-secret-key',
    );
    expect(modelCatalog.fetchModels).toHaveBeenCalledTimes(1);
    expect(memoryApi.updateConfig).not.toHaveBeenCalled();
    expect(memoryApi.fetchConfig).not.toHaveBeenCalled();
  });

  it('does not refetch server models when the key save fails', async () => {
    settingsState.updateApiKey.mockResolvedValue(false);
    const { serverApiKeyForm } = useOllamaConnection();
    serverApiKeyForm.draft.value = 'new-secret-key';

    await serverApiKeyForm.submit();

    expect(modelCatalog.fetchModels).not.toHaveBeenCalled();
    expect(memoryApi.updateConfig).not.toHaveBeenCalled();
  });

  it('saves the server host without writing to Memory', async () => {
    const { serverHostForm } = useOllamaConnection();
    serverHostForm.draft.value = 'https://ollama.com/api';

    await serverHostForm.submit();

    expect(settingsState.patchConfig).toHaveBeenCalledWith(
      'ollama',
      'host',
      'https://ollama.com/api',
    );
    expect(modelCatalog.fetchModels).toHaveBeenCalledTimes(1);
    expect(memoryApi.updateConfig).not.toHaveBeenCalled();
    expect(memoryApi.fetchConfig).not.toHaveBeenCalled();
  });

  it('writes a Memory host without touching server models', async () => {
    const { memoryHostForm } = useOllamaConnection();
    memoryHostForm.draft.value = 'https://other-memory/api';

    await memoryHostForm.submit();

    expect(memoryApi.updateConfig).toHaveBeenCalledWith({
      host: 'https://other-memory/api',
    });
    expect(modelCatalog.fetchModels).not.toHaveBeenCalled();
  });

  it('writes a Memory API key directly to Memory', async () => {
    const { memoryApiKeyForm } = useOllamaConnection();
    memoryApiKeyForm.draft.value = 'new-memory-secret';

    await memoryApiKeyForm.submit();

    expect(memoryApi.updateConfig).toHaveBeenCalledWith({
      apiKey: 'new-memory-secret',
    });
    expect(settingsState.updateApiKey).not.toHaveBeenCalled();
  });

  it('persists server warm-up without changing Memory', async () => {
    const { toggleWarmModelOnSelect } = useOllamaConnection();

    await toggleWarmModelOnSelect();

    expect(settingsState.patchConfig).toHaveBeenCalledWith(
      'ollama',
      'warmUpModels',
      true,
    );
    expect(memoryApi.updateConfig).not.toHaveBeenCalled();
    expect(memoryApi.fetchConfig).not.toHaveBeenCalled();
  });

  it('writes Memory warm-up directly to Memory', async () => {
    const { toggleMemoryWarmUp } = useOllamaConnection();

    await toggleMemoryWarmUp();

    expect(memoryApi.updateConfig).toHaveBeenCalledWith({
      warmUpModels: true,
    });
    expect(settingsState.patchConfig).not.toHaveBeenCalled();
  });

  it('resets the server without resetting Memory', async () => {
    const { resetServerConnection } = useOllamaConnection();

    await resetServerConnection();

    expect(settingsState.resetProvider).toHaveBeenCalledWith('ollama');
    expect(modelCatalog.fetchModels).toHaveBeenCalledTimes(1);
    expect(memoryApi.resetConfig).not.toHaveBeenCalled();
    expect(memoryApi.fetchConfig).not.toHaveBeenCalled();
  });

  it('resets Memory without resetting the server', async () => {
    const { resetMemoryConnection } = useOllamaConnection();

    await resetMemoryConnection();

    expect(memoryApi.resetConfig).toHaveBeenCalledTimes(1);
    expect(settingsState.resetProvider).not.toHaveBeenCalled();
    expect(modelCatalog.fetchModels).not.toHaveBeenCalled();
  });
});
