/** Partial article-like tool payload accepted for defensive normalization. */
export interface ExtractedArticleInput {
  /** Candidate source URL; non-string values normalize to an empty string. */
  url?: unknown;
  /** Candidate title; non-string values are omitted from the result. */
  title?: unknown;
  /** Candidate excerpt; non-string values normalize to an empty string. */
  snippet?: unknown;
}
