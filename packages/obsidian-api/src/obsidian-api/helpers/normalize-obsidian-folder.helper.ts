import { ObsidianClientError } from '../obsidian-client-error.js';

import { hasObsidianControlCharacters } from './has-obsidian-control-characters.helper.js';

/** Validate a vault-relative destination folder. An empty value means vault root. */
export function normalizeObsidianFolder(value: string): string {
  const raw = value.trim();
  if (raw.includes('\\') || raw.startsWith('/') || /^[a-z]:[\\/]/i.test(raw)) {
    throw new ObsidianClientError(
      'invalid_path',
      'A safe vault-relative destination folder is required',
      undefined,
      value,
    );
  }
  const input = raw.replace(/^\/+|\/+$/g, '');
  if (!input) return '';
  const segments = input.split('/');
  if (
    segments.some(
      (segment) =>
        !segment ||
        segment === '.' ||
        segment === '..' ||
        segment.toLowerCase() === '.obsidian' ||
        hasObsidianControlCharacters(segment),
    )
  ) {
    throw new ObsidianClientError(
      'invalid_path',
      'A safe vault-relative destination folder is required',
      undefined,
      value,
    );
  }
  if (input.length > 512) {
    throw new ObsidianClientError('invalid_path', 'Obsidian folders are limited to 512 characters', undefined, value);
  }
  return input;
}
