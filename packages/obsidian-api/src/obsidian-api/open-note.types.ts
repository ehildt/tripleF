import type { ObsidianErrorResult } from './obsidian-client-error.types.js';

/** Confirmed opening of an existing note in the Obsidian UI. */
export interface ObsidianOpenSuccess {
  /** Indicates a successful tool operation. */
  ok: true;
  /** Confirms that the plugin opened the note. */
  opened: true;
  /** Vault-relative path of the opened note. */
  path: string;
  /** Whether the note was opened in a new Obsidian leaf. */
  newLeaf: boolean;
}

/** Structured open-note outcome used by the model and working-note tracking. */
export type ObsidianOpenToolResult = ObsidianOpenSuccess | ObsidianErrorResult;
