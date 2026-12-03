import { ObsidianClientError } from '../obsidian-client-error.js';

/** Reject a note basename that duplicates any destination folder segment. */
export function assertObsidianNoteNameIsDistinct(filename: string, folder: string): void {
  const noteName = filename.toLowerCase();
  const conflict = folder.split('/').find((segment) => segment.trim().toLowerCase() === noteName);
  if (!conflict) return;
  throw new ObsidianClientError(
    'invalid_path',
    `The note name "${filename}" must differ from every destination folder name`,
    undefined,
    `${folder}/${filename}.md`,
  );
}
