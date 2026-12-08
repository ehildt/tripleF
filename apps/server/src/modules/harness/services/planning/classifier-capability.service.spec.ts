import { Test } from '@nestjs/testing';
import { describe, expect, it, vi } from 'vitest';

import { MEMORY_CLIENT_CONFIG } from '../../../memory-client/constants/memory-client.constants.js';
import { EodhdDiscoveryService } from '../../../provider-overrides/services/eodhd-discovery.service.js';
import { ProviderOverridesService } from '../../../provider-overrides/services/provider-overrides.service.js';
import { FinanceCapabilityService } from '../finance/finance-capability.service.js';

import { ClassifierCapabilityService } from './classifier-capability.service.js';

describe('ClassifierCapabilityService', () => {
  it('shares one Finance-filtered tool snapshot with domain compilation', async () => {
    const module = await Test.createTestingModule({
      providers: [
        ClassifierCapabilityService,
        FinanceCapabilityService,
        {
          provide: ProviderOverridesService,
          useValue: {
            getConfig: vi.fn(() => ({
              serper: {
                enabled: false,
                web: { enabled: false },
                images: { enabled: false },
                news: { enabled: false },
                places: { enabled: false },
                shopping: { enabled: false },
                reviews: { enabled: false },
                videos: { enabled: false },
                scrape: { enabled: false },
              },
              brightData: {
                enabled: false,
                web: { enabled: false },
                images: { enabled: false },
                news: { enabled: false },
                places: { enabled: false },
                shopping: { enabled: false },
                videos: { enabled: false },
                scrape: { enabled: false },
              },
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
              youtube: { enabled: false, videos: { enabled: false } },
              obsidian: { enabled: false },
            })),
          },
        },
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
        {
          provide: MEMORY_CLIENT_CONFIG,
          useValue: { enabled: true },
        },
      ],
    }).compile();
    const service = module.get(ClassifierCapabilityService);

    const snapshot = service.getSnapshot();

    expect(snapshot.enabledToolNames).toContain('eodhdQuote');
    expect(snapshot.enabledToolNames).not.toContain('eodhdIntraday');
    expect(snapshot.enabledToolNames).toContain('memory-partition-recall');
    expect(snapshot.domainCapabilities.map(({ domain }) => domain)).toEqual([
      'finance',
      'memory',
      'knowledge',
    ]);
  });
});
