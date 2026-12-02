/** Ollama host and masked API key exposed by a connection-overrides API. */
export interface OllamaConnectionConfig {
  /** Effective Ollama API base URL after applying live overrides. */
  host: string;
  /** Masked API key suitable for display, or absent when no key is configured. */
  apiKey?: string;
}
