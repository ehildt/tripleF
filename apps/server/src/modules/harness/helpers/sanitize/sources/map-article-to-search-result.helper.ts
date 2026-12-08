import type { EncyclopediaSearchResult } from '@triplef/agent/schemas';

import type { ExtractedArticleInput } from './map-article-to-search-result.helper.types.js';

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
