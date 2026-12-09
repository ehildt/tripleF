import {
  createBrightDataImageSearch,
  createBrightDataVideoSearch,
  type ToolDependencies,
  withSummary,
} from '@triplef/agent/tools';
import type { ToolSet } from 'ai';

import type { ProviderOverridesSnapshot } from '../../../../provider-overrides/services/provider-overrides.service.types.js';

/** Construct the enabled Bright Data-owned Media tools. */
export function createBrightDataMediaTools(
  config: ProviderOverridesSnapshot['brightData'],
  deps: ToolDependencies,
): ToolSet {
  if (!config.enabled || !config.apiKey || !config.serpZone) return {};
  const tools: ToolSet = {};

  if (config.images.enabled)
    tools.brightDataImageSearch = withSummary(
      createBrightDataImageSearch(deps),
    );

  if (config.videos.enabled)
    tools.brightDataVideoSearch = withSummary(
      createBrightDataVideoSearch(deps),
    );

  return tools;
}
