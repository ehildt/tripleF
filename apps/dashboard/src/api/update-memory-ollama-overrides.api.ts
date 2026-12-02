import type { OllamaConnectionConfig } from '@/types/ollama-connection-config.model';

import { getMemoryApiUrl } from './api-url';

/** Update only memory's Ollama connection and return its masked state. */
export async function updateMemoryOllamaOverrides(
  patch: Partial<OllamaConnectionConfig>,
): Promise<OllamaConnectionConfig> {
  const response = await fetch(getMemoryApiUrl('/api/v1/ollama-overrides'), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (!response.ok) {
    throw new Error(
      `Failed to save memory Ollama overrides: ${response.status}`,
    );
  }
  return (await response.json()) as OllamaConnectionConfig;
}
