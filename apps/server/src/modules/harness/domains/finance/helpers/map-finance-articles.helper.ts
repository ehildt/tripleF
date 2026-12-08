import type { FinanceResult } from '@triplef/agent/schemas';
import { isAbsoluteHttpUrl } from '@triplef/agent/schemas';

import type { ToolEntry } from '../../../helpers/execute/tool-entry.types.js';

import { readFinanceArticleSnippet } from './read-finance-article-snippet.helper.js';
import { readFinanceToolResults } from './read-finance-tool-results.helper.js';

/** Map normalized EODHD news rows to bounded Finance articles. */
export function mapFinanceArticles(
  toolResults: ToolEntry[],
): FinanceResult['articles'] {
  const articles: FinanceResult['articles'] = [];
  for (const result of readFinanceToolResults(toolResults, 'eodhdNews')) {
    if (articles.length >= 64) break;
    if (
      typeof result.link !== 'string' ||
      result.link.length > 2048 ||
      !isAbsoluteHttpUrl(result.link)
    ) {
      continue;
    }
    const snippet = readFinanceArticleSnippet(result);
    articles.push({
      url: result.link,
      ...(typeof result.title === 'string'
        ? { title: result.title.slice(0, 512) }
        : {}),
      ...(snippet ? { snippet: snippet.slice(0, 8000) } : {}),
      ...(typeof result.date === 'string'
        ? { publishedAt: result.date.slice(0, 128) }
        : {}),
    });
  }
  return articles;
}
