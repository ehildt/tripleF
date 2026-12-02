import { ObsidianClientError } from '../obsidian-client-error.js';

import { hasObsidianControlCharacters } from './has-obsidian-control-characters.helper.js';

/** Validate one vault-relative Markdown path before it reaches the REST client. */
export function normalizeObsidianNotePath(value: string): string {
  const input = value.trim();
  const invalid =
    !input ||
    input.includes('\\') ||
    !input.toLowerCase().endsWith('.md') ||
    input.startsWith('/') ||
    /^[a-z]:[\\/]/i.test(input) ||
    input
      .split('/')
      .some(
        (segment) =>
          !segment ||
          segment === '.' ||
          segment === '..' ||
          segment.toLowerCase() === '.obsidian' ||
          hasObsidianControlCharacters(segment),
      );
  if (invalid) {
    throw new ObsidianClientError(
      'invalid_path',
      'A safe vault-relative Markdown note path is required',
      undefined,
      value,
    );
  }
  if (input.length > 512) {
    throw new ObsidianClientError(
      'invalid_path',
      'Obsidian note paths are limited to 512 characters',
      undefined,
      value,
    );
  }
  return input;
}
