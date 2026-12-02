import type { ObsidianErrorResult } from './obsidian-client-error.types.js';

/** Confirmed non-overwriting Obsidian note creation. */
export interface ObsidianCreateSuccess {
  /** Indicates a successful tool operation. */
  ok: true;
  /** Confirms that a new note was created. */
  created: true;
  /** Vault-relative path of the created note. */
  path: string;
  /** Opaque revision token returned by the Obsidian plugin. */
  version: string;
}

/** Structured create-note outcome used by the model and working-note tracking. */
export type ObsidianCreateToolResult = ObsidianCreateSuccess | ObsidianErrorResult;
