import { describe, expect, it, vi } from 'vitest';

import { EodhdDiscoveryService } from '../../../provider-overrides/services/eodhd-discovery.service.js';
import { ProviderOverridesService } from '../../../provider-overrides/services/provider-overrides.service.js';

import { FinanceCapabilityService } from './finance-capability.service.js';

describe('FinanceCapabilityService', () => {
  it('applies provider endpoint flags before cached account capabilities', () => {
    const service = new FinanceCapabilityService(
      {
        getConfig: vi.fn(() => ({
          eodhd: {
            enabled: true,
            apiKey: 'secret',
            search: { enabled: false },
            quote: { enabled: true },
            history: { enabled: false },
            technical: { enabled: false },
            intraday: { enabled: true },
            news: { enabled: false },
            fundamentals: { enabled: false },
          },
        })),
      } as unknown as ProviderOverridesService,
      {
        getCached: vi.fn(() => ({
          endpoints: {
            search: true,
            quote: true,
            history: true,
            technical: true,
            intraday: false,
            news: true,
            fundamentals: true,
          },
        })),
      } as unknown as EodhdDiscoveryService,
    );

    expect(service.getEnabledToolNames()).toEqual(['eodhdQuote']);
  });

  it('returns no Finance tools without enabled provider credentials', () => {
    const service = new FinanceCapabilityService(
      {
        getConfig: vi.fn(() => ({
          eodhd: { enabled: true, apiKey: undefined },
        })),
      } as unknown as ProviderOverridesService,
      { getCached: vi.fn() } as unknown as EodhdDiscoveryService,
    );

    expect(service.getEnabledToolNames()).toEqual([]);
  });

  it('retains non-EODHD names in the existing endpoint filter API', () => {
    const service = new FinanceCapabilityService(
      {
        getConfig: vi.fn(() => ({ eodhd: { enabled: false } })),
      } as unknown as ProviderOverridesService,
      {
        getCached: vi.fn(() => ({
          endpoints: {
            search: true,
            quote: true,
            history: true,
            technical: true,
            intraday: false,
            news: true,
            fundamentals: true,
          },
        })),
      } as unknown as EodhdDiscoveryService,
    );

    expect(
      service.filterAvailableTools(['eodhdQuote', 'eodhdIntraday', 'webFetch']),
    ).toEqual(['eodhdQuote', 'webFetch']);
  });
});
