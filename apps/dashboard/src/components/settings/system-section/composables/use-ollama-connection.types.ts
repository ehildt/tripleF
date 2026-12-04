import type { ComputedRef, Ref } from 'vue';

import type { useApiKeyForm } from '../../composables/use-api-key-form';
import type { useHostForm } from '../../composables/use-host-form';
import type { useSettingsConfig } from '../../composables/use-settings-config';

/** Server and Memory Ollama connection workflow exposed to System settings. */
export interface OllamaConnectionSurface {
  /** Per-caller settings service retained with its state and actions wired together. */
  settings: ReturnType<typeof useSettingsConfig>;
  /** Whether the Memory connection is loading or being restored after failure. */
  isMemoryLoading: Ref<boolean>;
  /** Whether server warm-up is unavailable during loading or persistence. */
  isServerWarmUpDisabled: ComputedRef<boolean>;
  /** Whether independent Memory warm-up editing is loading or saving. */
  isMemoryWarmUpDisabled: ComputedRef<boolean>;
  /** Whether server model selection triggers local weight warm-up. */
  warmModelOnSelect: ComputedRef<boolean>;
  /** Whether Memory model selection triggers local weight warm-up. */
  memoryWarmModelOnSelect: ComputedRef<boolean>;
  /** Per-caller server API-key draft and submission workflow. */
  serverApiKeyForm: ReturnType<typeof useApiKeyForm>;
  /** Per-caller server host draft and submission workflow. */
  serverHostForm: ReturnType<typeof useHostForm>;
  /** Per-caller independent Memory API-key draft and submission workflow. */
  memoryApiKeyForm: ReturnType<typeof useApiKeyForm>;
  /** Per-caller independent Memory host draft and submission workflow. */
  memoryHostForm: ReturnType<typeof useHostForm>;
  /** Reset only the server connection to its environment baseline. */
  resetServerConnection: () => Promise<void>;
  /** Reset an independent Memory connection to its environment baseline. */
  resetMemoryConnection: () => Promise<void>;
  /** Toggle server warm-up without changing Memory. */
  toggleWarmModelOnSelect: () => Promise<void>;
  /** Toggle Memory warm-up independently of the server. */
  toggleMemoryWarmUp: () => Promise<void>;
}
