import type { ServerOllamaConnectionConfig } from '@/types/ollama-connection-config.model';

import { getApiUrl } from './api-url';

/** Read the server's effective Ollama settings with its API key masked. */
export async function fetchOllamaOverrides(): Promise<ServerOllamaConnectionConfig> {
  const response = await fetch(getApiUrl('/api/v1/ollama-overrides'));
  if (!response.ok)
    throw new Error(`Failed to load Ollama overrides: ${response.status}`);
  return (await response.json()) as ServerOllamaConnectionConfig;
}
