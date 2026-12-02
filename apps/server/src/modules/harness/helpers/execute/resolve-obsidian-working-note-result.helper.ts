import type { ObsidianWorkingNoteResult } from './resolve-obsidian-working-note.helper.types.js';

/** Resolve one explicit tool outcome without considering autonomous results. */
export function resolveObsidianWorkingNoteResult(
  toolName: string,
  value: ObsidianWorkingNoteResult,
  currentPath?: string,
): string | null | undefined {
  if (toolName === 'obsidianDeleteNote') {
    return value.deleted && value.path === currentPath ? null : undefined;
  }
  if (value.code === 'not_found' && value.path === currentPath) return null;
  if (value.ok === false || !value.path) return undefined;

  const adopted =
    (toolName === 'obsidianCreateNote' && value.created) ||
    (toolName === 'obsidianUpdateNote' && value.updated) ||
    (toolName === 'obsidianOpenNote' && value.opened);
  return adopted ? value.path : undefined;
}
