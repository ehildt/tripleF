/** Ollama host, masked API key, and warm-up setting exposed by an overrides API. */
export interface OllamaConnectionConfig {
  /** Effective Ollama API base URL after applying live overrides. */
  host: string;
  /** Masked API key suitable for display, or absent when no key is configured. */
  apiKey?: string;
  /** Whether selecting a local model preloads its weights. */
  warmUpModels: boolean;
}

/** Server-owned Ollama settings returned by the server overrides API. */
export interface ServerOllamaConnectionConfig extends OllamaConnectionConfig {
  /** Whether host/key and warm-up edits are mirrored to the memory app. */
  shareWithMemory: boolean;
}

/** Partial server Ollama patch accepted by the server overrides API. */
export interface OllamaOverridesPatch {
  /** New server host override. */
  host?: string;
  /** New server API key; an empty string restores the environment key. */
  apiKey?: string;
  /** New persisted memory-sharing preference. */
  shareWithMemory?: boolean;
  /** New persisted server warm-up preference. */
  warmUpModels?: boolean;
}
