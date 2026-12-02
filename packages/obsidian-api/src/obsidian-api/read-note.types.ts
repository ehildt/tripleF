import type { ObsidianDocumentMap } from './obsidian-client.types.js';
import type { ObsidianErrorResult } from './obsidian-client-error.types.js';

/** Confirmed note content and revision returned by the plugin. */
export interface ObsidianReadSuccess {
  /** Indicates a successful tool operation. */
  ok: true;
  /** Vault-relative path of the read note. */
  path: string;
  /** Bounded Markdown content returned by the read. */
  content: string;
  /** Normalized revision token for conditional writes. */
  version: string;
  /** Optional heading, block, and frontmatter targets at the same revision. */
  documentMap?: ObsidianDocumentMap;
}

/** Structured read-note outcome supplied to the model. */
export type ObsidianReadToolResult = ObsidianReadSuccess | ObsidianErrorResult;
