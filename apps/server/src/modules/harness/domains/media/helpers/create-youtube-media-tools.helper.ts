import {
  createYoutubeVideoSearch,
  type ToolDependencies,
  withSummary,
} from '@triplef/agent/tools';
import type { ToolSet } from 'ai';

import type { ProviderOverridesSnapshot } from '../../../../provider-overrides/services/provider-overrides.service.types.js';

/** Construct the YouTube Media tool when its provider and endpoint are enabled. */
export function createYoutubeMediaTools(
  config: ProviderOverridesSnapshot['youtube'],
  deps: ToolDependencies,
): ToolSet {
  if (!config.enabled || !config.apiKey || !config.videos.enabled) return {};
  return {
    youtubeVideoSearch: withSummary(createYoutubeVideoSearch(deps)),
  };
}
