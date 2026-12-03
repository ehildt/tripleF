import { assertObsidianNoteNameIsDistinct } from './assert-obsidian-note-name-is-distinct.helper.js';
import { hasObsidianControlCharacters } from './has-obsidian-control-characters.helper.js';
import { normalizeObsidianFolder } from './normalize-obsidian-folder.helper.js';
import { normalizeObsidianNotePath } from './normalize-obsidian-note-path.helper.js';

/** Convert a human title to a readable filename and confine it to the selected folder. */
export function buildObsidianNotePath(title: string, folder: string): string {
  const filename = Array.from(title.trim())
    .filter((character) => !hasObsidianControlCharacters(character))
    .join('')
    .replace(/[<>:"/\\|?*]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/[. ]+$/g, '')
    .slice(0, 200)
    .trim();
  const resolvedFilename = filename || 'Untitled';
  const normalizedFolder = normalizeObsidianFolder(folder);
  assertObsidianNoteNameIsDistinct(resolvedFilename, normalizedFolder);
  return normalizeObsidianNotePath(`${normalizedFolder ? `${normalizedFolder}/` : ''}${resolvedFilename}.md`);
}
