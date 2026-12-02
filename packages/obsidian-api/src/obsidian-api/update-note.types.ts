import type { ObsidianErrorResult } from './obsidian-client-error.types.js';

/** Fields shared by every conditional note update. */
interface ObsidianUpdateBase {
  /** Exact vault-relative path of the note being updated. */
  path: string;
  /** Revision returned by the latest read. */
  version: string;
}

/** Complete note-body replacement after a whole-note read. */
export interface ObsidianReplaceNoteInput extends ObsidianUpdateBase {
  /** Selects whole-note replacement. */
  mode: 'replaceNote';
  /** Complete replacement Markdown body. */
  content: string;
}

/** Conditional heading patch using targets from the document map. */
export interface ObsidianPatchHeadingInput extends ObsidianUpdateBase {
  /** Selects a heading patch. */
  mode: 'patchHeading';
  /** Exact nested heading path. */
  target: string[];
  /** Patch operation applied to the selected heading. */
  operation: 'append' | 'prepend' | 'replace' | 'delete';
  /** Whether the patch includes the heading marker itself. */
  scope?: 'content' | 'markerAndContent';
  /** Content required by non-delete heading operations. */
  content?: string;
  /** Whether the plugin may create a missing target heading. */
  createTargetIfMissing?: boolean;
}

/** Conditional frontmatter patch using targets from the document map. */
export interface ObsidianPatchFrontmatterInput extends ObsidianUpdateBase {
  /** Selects a frontmatter patch. */
  mode: 'patchFrontmatter';
  /** Frontmatter field path. */
  target: string;
  /** Patch operation applied to the selected field. */
  operation: 'append' | 'prepend' | 'replace' | 'delete';
  /** Value required by non-delete frontmatter operations. */
  value?: unknown;
  /** Whether the plugin may create a missing frontmatter field. */
  createTargetIfMissing?: boolean;
}

/** All supported conditional update inputs. */
export type ObsidianUpdateInput = ObsidianReplaceNoteInput | ObsidianPatchHeadingInput | ObsidianPatchFrontmatterInput;

/** Confirmed Obsidian note update and its new revision. */
export interface ObsidianUpdateSuccess {
  /** Indicates a successful tool operation. */
  ok: true;
  /** Confirms that an existing note was updated. */
  updated: true;
  /** Vault-relative path of the updated note. */
  path: string;
  /** New revision token returned by the plugin. */
  version: string;
}

/** Structured update-note outcome used by the model and working-note tracking. */
export type ObsidianUpdateToolResult = ObsidianUpdateSuccess | ObsidianErrorResult;
