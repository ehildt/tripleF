export interface OllamaConnectionConfig {
  /** Ollama API root used by the server. */
  host: string;
  /** Plaintext internally, masked at the public API boundary. */
  apiKey?: string;
}

/** Public System settings snapshot; the API key is always masked. */
export interface OllamaConnectionSettings extends OllamaConnectionConfig {
  /** Whether selecting a local model preloads its weights. */
  warmUpModels: boolean;
}

/**
 * Partial patch for the server Ollama connection. Each key merges into the
 * stored overrides independently.
 */
export type OllamaOverridesPatch = {
  /** Optional server host override. */
  host?: string;
  /** Optional server API-key override; an empty string restores the env key. */
  apiKey?: string;
  /** Whether selecting a local model preloads its weights. */
  warmUpModels?: boolean;
};
