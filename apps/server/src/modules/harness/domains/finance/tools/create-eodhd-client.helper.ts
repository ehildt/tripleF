import type { EodhdConfig, ToolDependencies } from '@triplef/agent/tools';

import { EodhdClient } from '../../../../stock-data/providers/eodhd/eodhd-client.js';

/** Build an EODHD client only when its integration and endpoint are enabled. */
export function createEodhdClient(
  deps: ToolDependencies,
  endpoint: keyof EodhdConfig,
): EodhdClient | null {
  const cfg = deps.getLiveConfig().eodhd;
  if (!cfg.enabled || !cfg.apiKey) return null;
  const endpointCfg = cfg[endpoint];
  if (
    !endpointCfg ||
    typeof endpointCfg !== 'object' ||
    !('enabled' in endpointCfg) ||
    !endpointCfg.enabled
  )
    return null;

  return new EodhdClient(cfg.apiKey);
}
