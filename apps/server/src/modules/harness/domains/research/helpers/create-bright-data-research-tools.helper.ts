import {
  createBrightDataNewsSearch,
  createBrightDataWebpageScrape,
  createBrightDataWebSearch,
  type ToolDependencies,
  withSummary,
} from '@triplef/agent/tools';
import type { ToolSet } from 'ai';

import type { ProviderOverridesSnapshot } from '../../../../provider-overrides/services/provider-overrides.service.types.js';

/** Construct the enabled Bright Data-owned Research tools. */
export function createBrightDataResearchTools(
  config: ProviderOverridesSnapshot['brightData'],
  deps: ToolDependencies,
): ToolSet {
  if (!config.enabled || !config.apiKey || !config.serpZone) return {};
  const tools: ToolSet = {};

  if (config.web.enabled)
    tools.brightDataWebSearch = withSummary(createBrightDataWebSearch(deps));

  if (config.news.enabled)
    tools.brightDataNewsSearch = withSummary(createBrightDataNewsSearch(deps));

  if (config.scrape.enabled)
    tools.brightDataWebpageScrape = withSummary(
      createBrightDataWebpageScrape(deps),
    );

  return tools;
}
