import type { OllamaConnectionConfig } from '@/types/ollama-connection-config.model';

import { getMemoryApiUrl } from './api-url';

/** Read memory's effective Ollama connection with its API key masked. */
export async function fetchMemoryOllamaOverrides(): Promise<OllamaConnectionConfig> {
  const response = await fetch(getMemoryApiUrl('/api/v1/ollama-overrides'));
  if (!response.ok) {
    throw new Error(
      `Failed to load memory Ollama overrides: ${response.status}`,
    );
  }
  return (await response.json()) as OllamaConnectionConfig;
}
