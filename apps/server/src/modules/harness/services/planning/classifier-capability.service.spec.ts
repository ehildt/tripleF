import { describe, expect, it, vi } from 'vitest';

import { FINANCE_DOMAIN_DEFINITION } from '../../domains/finance/finance.definition.js';
import { DomainRegistryService } from '../../domains/registry/domain-registry.service.js';

import { ClassifierCapabilityService } from './classifier-capability.service.js';

describe('ClassifierCapabilityService', () => {
  it('shares the registry capability view and filters the temporary legacy tool union', () => {
    const getSnapshot = vi.fn(() => ({
      capabilities: [FINANCE_DOMAIN_DEFINITION],
      enabledToolNames: [
        'eodhdQuote',
        'memory-partition-recall',
        'encyclopedia-search',
      ],
      registrations: [],
    }));
    const service = new ClassifierCapabilityService({
      getSnapshot,
    } as unknown as DomainRegistryService);
    const request = { filters: { conversationId: 'conversation-1' } };

    const snapshot = service.getSnapshot(request);

    expect(getSnapshot).toHaveBeenCalledWith(request);
    expect(snapshot.enabledToolNames).toEqual([
      'webFetch',
      'eodhdQuote',
      'memory-partition-recall',
    ]);
    expect(snapshot.domainCapabilities).toEqual([FINANCE_DOMAIN_DEFINITION]);
  });

  it('retains only the shared webFetch bridge when every domain is disabled', () => {
    const service = new ClassifierCapabilityService({
      getSnapshot: vi.fn(() => ({
        capabilities: [],
        enabledToolNames: [],
        registrations: [],
      })),
    } as unknown as DomainRegistryService);

    expect(service.getSnapshot()).toEqual({
      enabledToolNames: ['webFetch'],
      domainCapabilities: [],
    });
  });
});
