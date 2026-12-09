import {
  createSerperImageSearch,
  createSerperVideoSearch,
  type ToolDependencies,
  withSummary,
} from '@triplef/agent/tools';
import type { ToolSet } from 'ai';

import type { ProviderOverridesSnapshot } from '../../../../provider-overrides/services/provider-overrides.service.types.js';

import { summarizeMediaImageSearch } from './summarize-media-image-search.helper.js';

/** Construct the enabled Serper-owned Media tools. */
export function createSerperMediaTools(
  config: ProviderOverridesSnapshot['serper'],
  deps: ToolDependencies,
): ToolSet {
  if (!config.enabled || !config.apiKey) return {};
  const tools: ToolSet = {};

  if (config.images.enabled)
    tools.serperImageSearch = withSummary(
      createSerperImageSearch(deps),
      summarizeMediaImageSearch,
    );

  if (config.videos.enabled)
    tools.serperVideoSearch = withSummary(createSerperVideoSearch(deps));

  return tools;
}
