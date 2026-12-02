import { getApiUrl } from '@/api/api-url';

import type {
  ObsidianConnectionState,
  ObsidianStatusSnapshot,
} from './obsidian.api.types';

const STATES = new Set<ObsidianConnectionState>([
  'ready',
  'disabled',
  'unconfigured',
  'unreachable',
  'unauthorized',
  'tls_error',
  'unsupported',
  'invalid_response',
]);

/** Fetch only the safe health DTO; upstream response bodies are never exposed. */
export async function fetchObsidianStatus(
  force = false,
): Promise<ObsidianStatusSnapshot> {
  const response = await fetch(
    getApiUrl(
      `/api/v1/provider-overrides/obsidian/status${force ? '?force=true' : ''}`,
    ),
  );
  if (!response.ok) throw new Error(`Obsidian status HTTP ${response.status}`);
  const value = (await response.json()) as Partial<ObsidianStatusSnapshot>;

  if (
    typeof value.checkedAt !== 'string' ||
    typeof value.state !== 'string' ||
    !STATES.has(value.state as ObsidianConnectionState)
  )
    throw new Error('Invalid Obsidian status response');

  return value as ObsidianStatusSnapshot;
}
