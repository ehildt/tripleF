import type { ComputedRef, Ref } from 'vue';

import type { OllamaModel } from '@/types/ollama-model.model';

import type { useApiKeyForm } from '../../composables/use-api-key-form';
import type { useHostForm } from '../../composables/use-host-form';

/** Memory-owned Ollama connection, model catalog, and per-caller form state. */
export interface MemoryOllamaConnectionSurface {
  /** Whether the saved connection is currently loading or being restored. */
  isLoading: Ref<boolean>;
  /** Whether System owns the shared configuration and independent edits are disabled. */
  isShared: Ref<boolean>;
  /** Whether Memory model selection triggers local weight warm-up. */
  warmModelOnSelect: ComputedRef<boolean>;
  /** Whether warm-up editing is loading, saving, or managed by System. */
  isWarmUpDisabled: ComputedRef<boolean>;
  /** Whether the memory-owned model catalog is loading. */
  modelsLoading: Ref<boolean>;
  /** Whether the latest catalog load failed. */
  modelsError: Ref<boolean>;
  /** Locally hosted models available through memory's connection. */
  localModels: ComputedRef<OllamaModel[]>;
  /** Cloud models available through memory's connection. */
  cloudModels: ComputedRef<OllamaModel[]>;
  /** Per-caller API-key draft, focus, and submit workflow. */
  apiKeyForm: ReturnType<typeof useApiKeyForm>;
  /** Per-caller host draft and submit workflow. */
  hostForm: ReturnType<typeof useHostForm>;
  /** Reset memory's connection to its environment baseline. */
  resetConnection: () => Promise<void>;
  /** Toggle Memory warm-up while its configuration is independent. */
  toggleWarmModelOnSelect: () => Promise<void>;
}
