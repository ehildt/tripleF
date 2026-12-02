import { ObsidianClientError } from '../obsidian-client-error.js';

/** Convert the plugin's quoted strong ETag to the bare revision accepted by document maps. */
export function normalizeObsidianVersion(value: string | undefined): string {
  const version = value?.trim().replace(/^W\//, '').replace(/^"|"$/g, '');
  if (!version || /[\r\n]/.test(version)) {
    throw new ObsidianClientError('invalid_response', 'Obsidian did not return a usable note revision');
  }
  return version;
}
