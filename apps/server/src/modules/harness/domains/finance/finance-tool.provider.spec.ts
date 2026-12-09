import { describe, expect, it, vi } from 'vitest';

import type { ProviderOverridesService } from '../../../provider-overrides/services/provider-overrides.service.js';
import type { StockHistoryService } from '../../../stock-data/services/stock-history.service.js';

import type { FinanceCapabilityService } from './finance-capability.service.js';
import { FinanceToolProvider } from './finance-tool.provider.js';

function createProvider(configured: boolean) {
  const capability = {
    getEnabledToolNames: vi.fn(() => ['eodhdQuote', 'eodhdHistory']),
  } as unknown as FinanceCapabilityService;
  const overrides = {
    getConfig: vi.fn(() => ({
      eodhd: configured
        ? { enabled: true, apiKey: 'key' }
        : { enabled: false, apiKey: undefined },
    })),
  } as unknown as ProviderOverridesService;
  const stockHistory = {
    getHistory: vi.fn(),
  } as unknown as StockHistoryService;
  return {
    provider: new FinanceToolProvider(overrides, stockHistory, capability),
    capability,
  };
}

describe('FinanceToolProvider', () => {
  it('constructs only tools admitted by cached EODHD discovery', () => {
    const { provider } = createProvider(true);

    expect(Object.keys(provider.createTools())).toEqual([
      'eodhdQuote',
      'eodhdHistory',
    ]);
    expect(provider.getAvailableToolNames()).toEqual([
      'eodhdQuote',
      'eodhdHistory',
    ]);
  });

  it('constructs nothing without complete provider configuration', () => {
    const { provider, capability } = createProvider(false);

    expect(provider.createTools()).toEqual({});
    expect(capability.getEnabledToolNames).not.toHaveBeenCalled();
  });
});
