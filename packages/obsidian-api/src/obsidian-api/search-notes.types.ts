import type { ObsidianSearchResult } from './obsidian-client.types.js';
import type { ObsidianErrorResult } from './obsidian-client-error.types.js';

/** Successful bounded Obsidian vault search. */
export interface ObsidianSearchSuccess {
  /** Indicates a successful tool operation. */
  ok: true;
  /** Query echoed for result grounding. */
  query: string;
  /** Markdown-note results retained after validation and filtering. */
  results: ObsidianSearchResult[];
  /** Total matches reported by the plugin, or the retained result count. */
  totalResults: number;
  /** Whether result or match limits omitted additional information. */
  limited: boolean;
}

/** Structured search outcome supplied to the model. */
export type ObsidianSearchToolResult = ObsidianSearchSuccess | ObsidianErrorResult;
