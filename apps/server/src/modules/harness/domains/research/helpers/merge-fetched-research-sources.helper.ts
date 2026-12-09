import type { ResearchResult } from '@triplef/agent/schemas';

import type { ToolEntry } from '../../../helpers/execute/tool-entry.types.js';

import { createFetchedResearchSource } from './create-fetched-research-source.helper.js';
import { RESEARCH_SOURCE_BOUNDS } from './research-result.constant.js';

/** Merge fetched content into article sources without mutating the input array. */
export function mergeFetchedResearchSources(
  sources: ResearchResult['sources'],
  toolResults: ToolEntry[],
): ResearchResult['sources'] {
  const merged = sources.map((source) => ({ ...source }));
  for (const entry of toolResults) {
    const fetched = createFetchedResearchSource(entry);
    if (!fetched) continue;
    const existing = merged.find(({ url }) => url === fetched.url);
    if (existing) existing.content = fetched.content;
    else if (merged.length < RESEARCH_SOURCE_BOUNDS.sourceCount)
      merged.push(fetched);
  }
  return merged;
}
