import type { ResearchResult } from '@triplef/agent/schemas';

import type { ToolEntry } from '../../../helpers/execute/tool-entry.types.js';

import { createResearchSources } from './create-research-sources.helper.js';
import { mergeFetchedResearchSources } from './merge-fetched-research-sources.helper.js';

/** Map search and fetched-page results into compact Research sources without raw provider payloads. */
export function mapResearchResult(toolResults: ToolEntry[]): ResearchResult {
  return {
    sources: mergeFetchedResearchSources(
      createResearchSources(toolResults),
      toolResults,
    ),
  };
}
