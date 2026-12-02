import type { ObsidianErrorResult } from './obsidian-client-error.types.js';

/** Confirmed move of an Obsidian note to the plugin's trash. */
export interface ObsidianDeleteSuccess {
  /** Indicates a successful tool operation. */
  ok: true;
  /** Confirms that the selected note was moved to trash. */
  deleted: true;
  /** Vault-relative path of the deleted note. */
  path: string;
  /** Confirms that permanent deletion was not performed. */
  permanent: false;
}

/** Structured delete-note outcome used by the model and working-note tracking. */
export type ObsidianDeleteToolResult = ObsidianDeleteSuccess | ObsidianErrorResult;
