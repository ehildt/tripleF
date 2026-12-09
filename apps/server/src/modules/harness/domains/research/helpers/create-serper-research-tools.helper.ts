import {
  createSerperNewsSearch,
  createSerperWebpageScrape,
  createSerperWebSearch,
  type ToolDependencies,
  withSummary,
} from '@triplef/agent/tools';
import type { ToolSet } from 'ai';

import type { ProviderOverridesSnapshot } from '../../../../provider-overrides/services/provider-overrides.service.types.js';

/** Construct the enabled Serper-owned Research tools. */
export function createSerperResearchTools(
  config: ProviderOverridesSnapshot['serper'],
  deps: ToolDependencies,
): ToolSet {
  if (!config.enabled || !config.apiKey) return {};
  const tools: ToolSet = {};

  if (config.web.enabled)
    tools.serperWebSearch = withSummary(createSerperWebSearch(deps));

  if (config.news.enabled)
    tools.serperNewsSearch = withSummary(createSerperNewsSearch(deps));

  if (config.scrape.enabled)
    tools.serperWebpageScrape = withSummary(createSerperWebpageScrape(deps));

  return tools;
}
