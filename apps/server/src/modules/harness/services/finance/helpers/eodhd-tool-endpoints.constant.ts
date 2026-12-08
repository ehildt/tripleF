import type { EodhdEndpointKey } from '../../../../provider-overrides/services/eodhd-discovery.service.types.js';

/** Finance-owned mapping from each EODHD tool to the account endpoint it requires. */
export const EODHD_TOOL_ENDPOINTS: Readonly<
  Record<string, EodhdEndpointKey | undefined>
> = {
  eodhdSearch: 'search',
  eodhdQuote: 'quote',
  eodhdHistory: 'history',
  eodhdTechnical: 'technical',
  eodhdIntraday: 'intraday',
  eodhdNews: 'news',
  eodhdFundamentals: 'fundamentals',
} as const;
