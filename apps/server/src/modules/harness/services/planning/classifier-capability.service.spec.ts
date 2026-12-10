import { describe, expect, it, vi } from 'vitest';

import { FINANCE_DOMAIN_DEFINITION } from '../../domains/finance/finance.definition.js';
import { DomainRegistryService } from '../../domains/registry/domain-registry.service.js';

import { ClassifierCapabilityService } from './classifier-capability.service.js';

describe('ClassifierCapabilityService', () => {
  it('shares only the registry domain-capability view with classification', () => {
    const getSnapshot = vi.fn(() => ({
      capabilities: [FINANCE_DOMAIN_DEFINITION],
      enabledToolNames: ['eodhdQuote'],
      registrations: [],
    }));
    const service = new ClassifierCapabilityService({
      getSnapshot,
    } as unknown as DomainRegistryService);
    const request = { filters: { conversationId: 'conversation-1' } };

    const snapshot = service.getSnapshot(request);

    expect(getSnapshot).toHaveBeenCalledWith(request);
    expect(snapshot).toEqual({
      domainCapabilities: [FINANCE_DOMAIN_DEFINITION],
    });
  });

  it('returns no domain proposals when every domain is disabled', () => {
    const service = new ClassifierCapabilityService({
      getSnapshot: vi.fn(() => ({
        capabilities: [],
        enabledToolNames: [],
        registrations: [],
      })),
    } as unknown as DomainRegistryService);

    expect(service.getSnapshot()).toEqual({ domainCapabilities: [] });
  });
});
