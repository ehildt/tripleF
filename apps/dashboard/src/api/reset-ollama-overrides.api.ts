import type { ServerOllamaConnectionConfig } from '@/types/ollama-connection-config.model';

import { getApiUrl } from './api-url';

/** Reset only the server connection to its environment baseline. */
export async function resetOllamaOverrides(): Promise<ServerOllamaConnectionConfig> {
  const response = await fetch(getApiUrl('/api/v1/ollama-overrides'), {
    method: 'DELETE',
  });
  if (!response.ok) {
    throw new Error(`Failed to reset Ollama overrides: ${response.status}`);
  }
  return (await response.json()) as ServerOllamaConnectionConfig;
}
