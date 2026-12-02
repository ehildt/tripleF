import type { ObsidianToolCategory } from './resolve-obsidian-tool-category.helper.types.js';

/** Keep vault activity categories out of the generic provider dispatcher. */
export function resolveObsidianToolCategory(
  toolName: string,
): ObsidianToolCategory | undefined {
  switch (toolName) {
    case 'obsidianSearchNotes':
      return 'obsidianSearch';
    case 'obsidianReadNote':
      return 'obsidianRead';
    case 'obsidianCreateNote':
      return 'obsidianCreate';
    case 'obsidianUpdateNote':
      return 'obsidianUpdate';
    case 'obsidianDeleteNote':
      return 'obsidianDelete';
    case 'obsidianOpenNote':
      return 'obsidianOpen';
    default:
      return undefined;
  }
}
