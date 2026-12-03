import { getMemoryApiUrl } from './api-url';

/**
 * Ask Memory to preload a selected local model. Memory owns the persisted
 * preference, cloud-model check, deduplication, and best-effort failure logs.
 */
export async function warmMemoryModel(model: string): Promise<void> {
  try {
    await fetch(getMemoryApiUrl('/api/v1/ollama-models/warm'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model }),
    });
  } catch {
    // Memory warm-up is best-effort and never blocks a Settings selection.
  }
}
