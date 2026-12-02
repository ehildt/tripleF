import type { ModelsCatalog } from '@/types/models-catalog.model';

import { getMemoryApiUrl } from './api-url';

/** Fetch the catalog through memory's own Ollama connection. */
export async function fetchMemoryModels(): Promise<
  Pick<ModelsCatalog, 'models'>
> {
  const response = await fetch(getMemoryApiUrl('/api/v1/ollama-models'));
  if (!response.ok) {
    throw new Error(`Failed to load memory models: ${response.status}`);
  }
  return (await response.json()) as Pick<ModelsCatalog, 'models'>;
}
