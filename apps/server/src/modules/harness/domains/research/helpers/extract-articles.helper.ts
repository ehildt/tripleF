import type { ToolEntry } from '../../../helpers/execute/tool-entry.types.js';

import { createExtractedArticle } from './create-extracted-article.helper.js';
import type {
  ArticleResultPayload,
  ExtractedArticle,
} from './extract-articles.types.js';
import { isArticleToolName } from './is-article-tool-name.helper.js';

/**
 * Extract article-like entries from search/fetch results. Deduplicates by URL.
 */
export function extractArticles(toolResults: ToolEntry[]): ExtractedArticle[] {
  const articles: ExtractedArticle[] = [];
  const seen = new Set<string>();

  for (const tr of toolResults) {
    // Dedicated commerce, places, and media pipelines own their result shapes.
    if (!isArticleToolName(tr.toolName)) continue;

    const data = tr.result as ArticleResultPayload | undefined;
    if (!data?.results) continue;

    for (const result of data.results) {
      const article = createExtractedArticle(result);
      if (!article || seen.has(article.url)) continue;
      seen.add(article.url);
      articles.push(article);
    }
  }

  return articles;
}
