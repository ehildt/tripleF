import { ObsidianClient, ObsidianClientError } from '@triplef/obsidian-api';

import type { ToolDependencies } from '../types/tool-dependencies.types.js';

/** Resolve the current integration config at call time, never at module import. */
export function createObsidianClient(deps: ToolDependencies): ObsidianClient {
  const config = deps.getLiveConfig().obsidian;
  if (!config?.enabled || !config.baseUrl || !config.apiKey) {
    throw new ObsidianClientError('disabled', 'Obsidian integration is not enabled and fully configured');
  }
  return new ObsidianClient(config);
}
