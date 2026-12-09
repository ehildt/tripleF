import type { InvalidObsidianDestination } from './create-invalid-obsidian-destination.helper.types.js';

/** Create the consistent tool result for an out-of-scope autonomous path. */
export function createInvalidObsidianDestination(
  path?: string,
): InvalidObsidianDestination {
  return {
    ok: false,
    code: 'invalid_path',
    message:
      'Autonomous Obsidian edits must stay under the configured or established conversation folder, except for the bound working note',
    path,
  };
}
