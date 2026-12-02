/** Partial Obsidian tool outcome used to resolve a working-note binding. */
export interface ObsidianWorkingNoteResult {
  /** Whether the tool operation succeeded, when explicitly reported. */
  ok?: boolean;
  /** Machine-readable failure code, including `not_found`. */
  code?: string;
  /** Vault-relative path affected by the operation. */
  path?: string;
  /** Whether a note was actually created. */
  created?: boolean;
  /** Whether an existing note was actually updated. */
  updated?: boolean;
  /** Whether the note was moved to trash. */
  deleted?: boolean;
  /** Whether the note was opened in the Obsidian UI. */
  opened?: boolean;
}
