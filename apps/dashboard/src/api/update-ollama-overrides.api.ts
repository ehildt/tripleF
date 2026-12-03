import type { OllamaOverridesPatch } from '@/types/ollama-connection-config.model';

import { getApiUrl } from './api-url';

/**
 * Persist one server Ollama settings patch. The server performs any required
 * memory synchronization before resolving this request successfully.
 */
export async function updateOllamaOverrides(
  patch: OllamaOverridesPatch,
): Promise<void> {
  const response = await fetch(getApiUrl('/api/v1/ollama-overrides'), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (!response.ok) {
    throw new Error(`Failed to save Ollama overrides: ${response.status}`);
  }
}
