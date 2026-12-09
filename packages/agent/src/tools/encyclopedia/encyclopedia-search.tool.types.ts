import type { EncyclopediaSearchHit } from '../../schemas/encyclopedia/encyclopedia-search.model.js';

/** Application search dependency used by the encyclopedia-search tool. */
export interface EncyclopediaSearchDeps {
  /** Execute one semantic knowledge search with optional source restrictions. */
  search: (input: {
    /** Natural-language knowledge query. */
    text: string;
    /** Exact document URL restricting the search to one document. */
    url?: string;
    /** Optional source-domain restriction. */
    domain?: string;
    /** Maximum number of passages to return. */
    limit?: number;
  }) => Promise<EncyclopediaSearchHit[]>;
}

/** Structured raw encyclopedia hits retained for typed Knowledge results. */
export interface EncyclopediaSearchToolResult {
  /** Verbatim source passages and continuation coordinates in relevance order. */
  hits: EncyclopediaSearchHit[];
}
