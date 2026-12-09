import type { EncyclopediaDocumentResult } from '../../schemas/encyclopedia/encyclopedia-document.model.js';

/** Application document reader used by the encyclopedia-read tool. */
export interface EncyclopediaReadDeps {
  /** Read one bounded document window by its exact source URL. */
  readDocument: (input: {
    /** Exact source URL returned by encyclopedia search. */
    url: string;
    /** Zero-based first chunk to include. */
    offset?: number;
    /** Maximum content characters in the returned window. */
    maxChars?: number;
  }) => Promise<EncyclopediaDocumentResult | null>;
}

/** Structured raw document window retained for typed Knowledge results. */
export interface EncyclopediaReadToolResult {
  /** Requested document window, or null when the exact URL is unknown. */
  document: EncyclopediaDocumentResult | null;
}
