import type { ResearchResult } from '@triplef/agent/schemas';
import { isAbsoluteHttpUrl } from '@triplef/agent/schemas';

import type { ToolEntry } from '../../../helpers/execute/tool-entry.types.js';

import { extractArticles } from './extract-articles.helper.js';
import { RESEARCH_SOURCE_BOUNDS } from './research-result.constant.js';

/** Create the bounded article-metadata portion of a Research result. */
export function createResearchSources(
  toolResults: ToolEntry[],
): ResearchResult['sources'] {
  return extractArticles(toolResults)
    .filter(
      ({ url }) =>
        typeof url === 'string' &&
        url.length <= RESEARCH_SOURCE_BOUNDS.urlChars &&
        isAbsoluteHttpUrl(url),
    )
    .slice(0, RESEARCH_SOURCE_BOUNDS.sourceCount)
    .map((article) => ({
      url: article.url,
      title: article.title?.slice(0, RESEARCH_SOURCE_BOUNDS.titleChars),
      snippet: article.snippet?.slice(0, RESEARCH_SOURCE_BOUNDS.snippetChars),
      source: article.sourceName?.slice(0, RESEARCH_SOURCE_BOUNDS.sourceChars),
      publishedAt: article.date?.slice(
        0,
        RESEARCH_SOURCE_BOUNDS.publishedAtChars,
      ),
      ...(article.imageUrl ? { imageUrl: article.imageUrl } : {}),
    }));
}
