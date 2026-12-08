import { describe, expect, it } from 'vitest';

import type {
  EodhdCapabilities,
  EodhdEndpointKey,
} from '../../../../provider-overrides/services/eodhd-discovery.service.types.js';

import { EODHD_TOOL_ENDPOINTS } from './eodhd-tool-endpoints.constant.js';
import { filterEodhdToolsByCapabilities } from './filter-eodhd-tools-by-capabilities.helper.js';

function createCapabilities(
  overrides: Partial<Record<EodhdEndpointKey, boolean>> = {},
): EodhdCapabilities {
  return {
    endpoints: {
      search: true,
      quote: true,
      history: true,
      technical: true,
      intraday: true,
      news: true,
      fundamentals: true,
      ...overrides,
    },
  };
}

describe('filterEodhdToolsByCapabilities', () => {
  it('returns configured tools unchanged when capabilities are not discovered', () => {
    const tools = ['eodhdQuote', 'webFetch'];
    expect(filterEodhdToolsByCapabilities(tools)).toBe(tools);
  });

  it('filters every declared Finance endpoint, including intraday', () => {
    for (const [toolName, endpoint] of Object.entries(EODHD_TOOL_ENDPOINTS)) {
      if (!endpoint) throw new Error(`Missing endpoint for ${toolName}`);
      expect(
        filterEodhdToolsByCapabilities(
          [toolName],
          createCapabilities({ [endpoint]: false }),
        ),
      ).toEqual([]);
    }
  });

  it('keeps enabled and non-Finance tools', () => {
    expect(
      filterEodhdToolsByCapabilities(
        ['eodhdQuote', 'eodhdHistory', 'eodhdIntraday', 'webFetch'],
        createCapabilities({ quote: false, intraday: false }),
      ),
    ).toEqual(['eodhdHistory', 'webFetch']);
  });
});
