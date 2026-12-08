import type { EodhdCapabilities } from '../../../../provider-overrides/services/eodhd-discovery.service.types.js';

import { EODHD_TOOL_ENDPOINTS } from './eodhd-tool-endpoints.constant.js';

/**
 * Drop Finance tools whose EODHD endpoint the key's plan does not include.
 * With no discovered snapshot the configured tools remain available and the
 * provider's existing graceful failure behavior is preserved.
 */
export function filterEodhdToolsByCapabilities(
  toolNames: string[],
  capabilities?: EodhdCapabilities,
): string[] {
  if (!capabilities) return toolNames;
  return toolNames.filter((name) => {
    const endpoint = EODHD_TOOL_ENDPOINTS[name];
    return !endpoint || capabilities.endpoints[endpoint] !== false;
  });
}
