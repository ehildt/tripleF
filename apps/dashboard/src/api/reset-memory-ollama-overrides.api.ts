import type { OllamaConnectionConfig } from '@/types/ollama-connection-config.model';

import { getMemoryApiUrl } from './api-url';

/** Reset only memory's Ollama connection to its environment baseline. */
export async function resetMemoryOllamaOverrides(): Promise<OllamaConnectionConfig> {
  const response = await fetch(getMemoryApiUrl('/api/v1/ollama-overrides'), {
    method: 'DELETE',
  });
  if (!response.ok) {
    throw new Error(
      `Failed to reset memory Ollama overrides: ${response.status}`,
    );
  }
  return (await response.json()) as OllamaConnectionConfig;
}
