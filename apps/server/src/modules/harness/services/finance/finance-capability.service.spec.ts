import { Test } from '@nestjs/testing';
import { describe, expect, it, vi } from 'vitest';

import { EodhdDiscoveryService } from '../../../provider-overrides/services/eodhd-discovery.service.js';

import { FinanceCapabilityService } from './finance-capability.service.js';

describe('FinanceCapabilityService', () => {
  it('applies the cached account snapshot to Finance tools', async () => {
    const module = await Test.createTestingModule({
      providers: [
        FinanceCapabilityService,
        {
          provide: EodhdDiscoveryService,
          useValue: {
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
          },
        },
      ],
    }).compile();
    const service = module.get(FinanceCapabilityService);

    expect(
      service.filterAvailableTools(['eodhdQuote', 'eodhdIntraday', 'webFetch']),
    ).toEqual(['eodhdQuote', 'webFetch']);
  });
});
