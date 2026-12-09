import { isTrustedImageUrl } from '@triplef/agent/schemas';

import { deriveArticleSourceName } from './derive-article-source-name.helper.js';
import type {
  ArticleResultEntry,
  ExtractedArticleWithUrl,
} from './extract-articles.types.js';

/** Normalize one URL-bearing raw result into the shared article shape. */
export function createExtractedArticle(
  result: ArticleResultEntry,
): ExtractedArticleWithUrl | undefined {
  const url = result.url || result.link;
  if (!url) return undefined;
  return {
    title: result.title || '',
    snippet: result.snippet || result.description || '',
    url,
    sourceName: deriveArticleSourceName(url, result.source),
    date: result.date || '',
    imageUrl: isTrustedImageUrl(result.imageUrl || '') ? result.imageUrl : '',
  };
}
