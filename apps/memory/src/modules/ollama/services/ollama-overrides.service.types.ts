export interface OllamaConnectionConfig {
  /** Effective Ollama API root used by Memory. */
  host: string;
  /** Plaintext internally and masked at the public API boundary. */
  apiKey?: string;
}

/** Public Memory Ollama settings; the API key is always masked. */
export interface OllamaConnectionSettings extends OllamaConnectionConfig {
  /** Whether selecting a local Memory model preloads its weights. */
  warmUpModels: boolean;
}

/**
 * Partial patch for the Ollama connection. Each key merges into the stored
 * overrides independently, so a patch may touch only the host or the key.
 */
export type OllamaOverridesPatch = {
  /** Optional Memory host override; trailing slashes are removed. */
  host?: string;
  /**
   * Null explicitly disables authentication, including over a non-empty env
   * key. An empty string clears the override and restores that env baseline.
   */
  apiKey?: string | null;
  /** Whether selecting a local Memory model preloads its weights. */
  warmUpModels?: boolean;
};
