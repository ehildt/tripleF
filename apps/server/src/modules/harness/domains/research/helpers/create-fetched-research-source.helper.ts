import type { ResearchResult } from '@triplef/agent/schemas';
import { isAbsoluteHttpUrl } from '@triplef/agent/schemas';

import type { ToolEntry } from '../../../helpers/execute/tool-entry.types.js';

import { RESEARCH_SOURCE_BOUNDS } from './research-result.constant.js';

/** Normalize one fetched-page result into a bounded Research source. */
export function createFetchedResearchSource(
  entry: ToolEntry,
): ResearchResult['sources'][number] | undefined {
  if (
    entry.toolName !== 'webFetch' &&
    !entry.toolName.endsWith('WebpageScrape')
  )
    return undefined;

  const data = entry.result as { url?: string; content?: string } | undefined;
  if (
    !data?.url ||
    data.url.length > RESEARCH_SOURCE_BOUNDS.urlChars ||
    !isAbsoluteHttpUrl(data.url) ||
    !data.content
  )
    return undefined;

  return {
    url: data.url,
    content: data.content.slice(0, RESEARCH_SOURCE_BOUNDS.fetchedContentChars),
  };
}
