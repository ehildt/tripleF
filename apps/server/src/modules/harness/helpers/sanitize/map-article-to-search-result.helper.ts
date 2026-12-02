import type { EncyclopediaSearchResult } from '@triplef/agent/schemas';

/** Partial article-like tool payload accepted for defensive normalization. */
interface ExtractedArticleInput {
  /** Candidate source URL; non-string values normalize to an empty string. */
  url?: unknown;
  /** Candidate title; non-string values are omitted from the result. */
  title?: unknown;
  /** Candidate excerpt; non-string values normalize to an empty string. */
  snippet?: unknown;
}

/** Normalize an extracted article into the encyclopedia search-result shape. */
export function mapArticleToSearchResult(
  article: ExtractedArticleInput,
): EncyclopediaSearchResult {
  return {
    url: typeof article.url === 'string' ? article.url : '',
    title: typeof article.title === 'string' ? article.title : undefined,
    snippet: typeof article.snippet === 'string' ? article.snippet : '',
  };
}
