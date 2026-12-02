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
  if (!filename) {
    return normalizeObsidianNotePath('Untitled.md');
  }
  const normalizedFolder = normalizeObsidianFolder(folder);
  return normalizeObsidianNotePath(`${normalizedFolder ? `${normalizedFolder}/` : ''}${filename}.md`);
}
