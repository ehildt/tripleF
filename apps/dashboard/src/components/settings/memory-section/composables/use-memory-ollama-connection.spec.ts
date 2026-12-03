import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { useMemoryOllamaConnection } from './use-memory-ollama-connection';

const api = vi.hoisted(() => ({
  fetchConfig: vi.fn(),
  fetchServerConfig: vi.fn(),
  updateConfig: vi.fn(),
  resetConfig: vi.fn(),
  fetchModels: vi.fn(),
}));

vi.mock('@/api/fetch-memory-ollama-overrides.api', () => ({
  fetchMemoryOllamaOverrides: api.fetchConfig,
}));
vi.mock('@/api/fetch-ollama-overrides.api', () => ({
  fetchOllamaOverrides: api.fetchServerConfig,
}));
vi.mock('@/api/update-memory-ollama-overrides.api', () => ({
  updateMemoryOllamaOverrides: api.updateConfig,
}));
vi.mock('@/api/reset-memory-ollama-overrides.api', () => ({
  resetMemoryOllamaOverrides: api.resetConfig,
}));
vi.mock('@/api/fetch-memory-models.api', () => ({
  fetchMemoryModels: api.fetchModels,
}));

async function setup() {
  let connection!: ReturnType<typeof useMemoryOllamaConnection>;
  const wrapper = mount(
    defineComponent({
      setup() {
        connection = useMemoryOllamaConnection();
        return () => h('div');
      },
    }),
  );
  await flushPromises();
  return { connection, wrapper };
}

describe('useMemoryOllamaConnection', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    api.fetchConfig.mockResolvedValue({
      host: 'https://memory:11434/api',
      apiKey: '****************',
      warmUpModels: false,
    });
    api.fetchServerConfig.mockResolvedValue({
      host: 'https://server:11434/api',
      shareWithMemory: false,
      warmUpModels: false,
    });
    api.updateConfig.mockImplementation(async (patch) => ({
      host: patch.host ?? 'https://memory:11434/api',
      apiKey: '****************',
      warmUpModels: patch.warmUpModels ?? false,
    }));
    api.resetConfig.mockResolvedValue({
      host: 'https://127.0.0.1:11434/api',
      warmUpModels: false,
    });
    api.fetchModels.mockResolvedValue({
      models: [
        {
          model: 'local:latest',
          origin: 'local',
          capabilities: ['completion'],
        },
        {
          model: 'cloud:latest',
          origin: 'cloud',
          capabilities: ['completion'],
        },
      ],
    });
  });

  it('loads the memory connection and its own model catalog', async () => {
    const { connection, wrapper } = await setup();

    expect(connection.hostForm.draft.value).toBe('https://memory:11434/api');
    expect(connection.apiKeyForm.draft.value).toBe('****************');
    expect(connection.localModels.value.map((model) => model.model)).toEqual([
      'local:latest',
    ]);
    expect(connection.cloudModels.value.map((model) => model.model)).toEqual([
      'cloud:latest',
    ]);
    expect(api.fetchConfig).toHaveBeenCalledTimes(1);
    expect(api.fetchServerConfig).toHaveBeenCalledTimes(1);
    expect(connection.isShared.value).toBe(false);
    expect(connection.warmModelOnSelect.value).toBe(false);
    expect(api.fetchModels).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  it('writes a host directly to memory and refreshes memory models', async () => {
    const { connection, wrapper } = await setup();
    connection.hostForm.draft.value = 'https://other-memory:11434/api';

    await connection.hostForm.submit();

    expect(api.updateConfig).toHaveBeenCalledWith({
      host: 'https://other-memory:11434/api',
    });
    expect(api.fetchModels).toHaveBeenCalledTimes(2);
    expect(connection.hostForm.draft.value).toBe(
      'https://other-memory:11434/api',
    );
    wrapper.unmount();
  });

  it('writes an API key directly to memory and refreshes the masked config', async () => {
    const { connection, wrapper } = await setup();
    connection.apiKeyForm.draft.value = 'new-secret';

    await connection.apiKeyForm.submit();

    expect(api.updateConfig).toHaveBeenCalledWith({ apiKey: 'new-secret' });
    expect(connection.apiKeyForm.draft.value).toBe('****************');
    expect(api.fetchModels).toHaveBeenCalledTimes(2);
    wrapper.unmount();
  });

  it('resets only the memory connection', async () => {
    const { connection, wrapper } = await setup();

    await connection.resetConnection();

    expect(api.resetConfig).toHaveBeenCalledTimes(1);
    expect(connection.hostForm.draft.value).toBe('https://127.0.0.1:11434/api');
    expect(api.fetchModels).toHaveBeenCalledTimes(2);
    wrapper.unmount();
  });

  it('writes independent Memory warm-up without refreshing the catalog', async () => {
    const { connection, wrapper } = await setup();

    await connection.toggleWarmModelOnSelect();

    expect(api.updateConfig).toHaveBeenCalledWith({ warmUpModels: true });
    expect(api.fetchModels).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  it('blocks independent writes when System sharing is enabled', async () => {
    api.fetchServerConfig.mockResolvedValue({
      host: 'https://server:11434/api',
      shareWithMemory: true,
      warmUpModels: true,
    });
    const { connection, wrapper } = await setup();
    connection.hostForm.draft.value = 'https://other-memory:11434/api';
    connection.apiKeyForm.draft.value = 'new-secret';

    await connection.hostForm.submit();
    await connection.apiKeyForm.submit();
    await connection.resetConnection();
    await connection.toggleWarmModelOnSelect();

    expect(connection.isShared.value).toBe(true);
    expect(api.updateConfig).not.toHaveBeenCalled();
    expect(api.resetConfig).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('keeps the composable usable when the memory catalog is unavailable', async () => {
    api.fetchModels.mockRejectedValue(new Error('Ollama offline'));
    const { connection, wrapper } = await setup();

    expect(connection.modelsError.value).toBe(true);
    expect(connection.modelsLoading.value).toBe(false);
    expect(connection.localModels.value).toEqual([]);
    expect(connection.cloudModels.value).toEqual([]);
    wrapper.unmount();
  });
});
