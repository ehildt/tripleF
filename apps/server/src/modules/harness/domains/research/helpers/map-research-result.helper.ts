import type { ResearchResult } from '@triplef/agent/schemas';
import { isAbsoluteHttpUrl } from '@triplef/agent/schemas';

import type { ToolEntry } from '../../../helpers/execute/tool-entry.types.js';

import { extractArticles } from './extract-articles-from-tools.helper.js';

/** Map search and fetched-page results into compact Research sources without raw provider payloads. */
export function mapResearchResult(toolResults: ToolEntry[]): ResearchResult {
  const sources: ResearchResult['sources'] = extractArticles(toolResults)
    .filter(
      ({ url }) =>
        typeof url === 'string' && url.length <= 2048 && isAbsoluteHttpUrl(url),
    )
    .slice(0, 64)
    .map((article) => ({
      url: article.url,
      title: article.title?.slice(0, 512),
      snippet: article.snippet?.slice(0, 8000),
      source: article.sourceName?.slice(0, 256),
      publishedAt: article.date?.slice(0, 128),
      ...(article.imageUrl ? { imageUrl: article.imageUrl } : {}),
    }));

  for (const entry of toolResults) {
    if (
      entry.toolName !== 'webFetch' &&
      !entry.toolName.endsWith('WebpageScrape')
    ) {
      continue;
    }
    const data = entry.result as { url?: string; content?: string } | undefined;
    if (
      !data?.url ||
      data.url.length > 2048 ||
      !isAbsoluteHttpUrl(data.url) ||
      !data.content
    ) {
      continue;
    }
    const content = data.content.slice(0, 65_536);
    const existing = sources.find(({ url }) => url === data.url);
    if (existing) existing.content = content;
    else if (sources.length < 64) sources.push({ url: data.url, content });
  }

  return { sources };
}
