import { Injectable } from '@nestjs/common';
import { ALL_TOOL_NAMES } from '@triplef/agent/schemas';

import type { DomainAvailabilityRequest } from '../../domains/registry/domain-availability.model.js';
import { DomainRegistryService } from '../../domains/registry/domain-registry.service.js';

import type { ClassifierCapabilitySnapshot } from './classifier-capability.service.types.js';

/** Expose the registry-driven capability snapshot to interpretation and plan compilation. */
@Injectable()
export class ClassifierCapabilityService {
  constructor(private readonly domainRegistry: DomainRegistryService) {}

  /**
   * Materialize one domain snapshot. The legacy tool list is temporarily derived
   * from the same availability data until isolated execution replaces it in 1D.
   */
  getSnapshot(
    request?: DomainAvailabilityRequest,
  ): ClassifierCapabilitySnapshot {
    const snapshot = this.domainRegistry.getSnapshot(request);
    const enabled = new Set(snapshot.enabledToolNames);
    // webFetch remains the shared deterministic Research/legacy fetch bridge.
    enabled.add('webFetch');

    return {
      enabledToolNames: ALL_TOOL_NAMES.filter((name) => enabled.has(name)),
      domainCapabilities: snapshot.capabilities,
    };
  }
}
