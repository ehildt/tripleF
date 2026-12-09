/** Raw result fields accepted from article-producing tool payloads. */
export interface ArticleResultEntry {
  /** Article or result title supplied by the tool. */
  title?: string;
  /** Short excerpt supplied by search results. */
  snippet?: string;
  /** Canonical result URL. */
  url?: string;
  /** Provider slug or publisher display name. */
  source?: string;
  /** Publication date in the provider's representation. */
  date?: string;
  /** Fallback excerpt supplied by fetched results. */
  description?: string;
  /** Alternative result URL used by search providers. */
  link?: string;
  /** Preview image URL validated before entering article context. */
  imageUrl?: string;
}

/** Structured list payload returned by article-producing tools. */
export interface ArticleResultPayload {
  /** Raw results eligible for normalization. */
  results?: ArticleResultEntry[];
}

/** Normalized article with the URL required for deduplication and citations. */
export type ExtractedArticleWithUrl = ExtractedArticle & { url: string };

/**
 * Article-like context entry normalized from supported tool payloads. `lang`
 * starts unset and is filled later by language tagging in the sanitize step;
 * upstream results carry no language flag except dedicated YouTube search.
 */
export interface ExtractedArticle {
  /** Article or result title supplied by the tool. */
  title?: string;
  /** Short excerpt or summary used as model-facing context. */
  snippet?: string;
  /** Canonical source URL when the tool provides one. */
  url?: string;
  /** Publisher or source display name. */
  sourceName?: string;
  /** Publication date in the upstream tool's representation. */
  date?: string;
  /** Preview image associated with the article. */
  imageUrl?: string;
  /** Language tag assigned during sanitization or supplied by YouTube search. */
  lang?: string;
}
