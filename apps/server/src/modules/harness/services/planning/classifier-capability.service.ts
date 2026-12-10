import { Injectable } from '@nestjs/common';

import type { DomainAvailabilityRequest } from '../../domains/registry/domain-availability.model.js';
import { DomainRegistryService } from '../../domains/registry/domain-registry.service.js';

import type { ClassifierCapabilitySnapshot } from './classifier-capability.service.types.js';

/** Expose the registry-driven capability snapshot to interpretation and plan compilation. */
@Injectable()
export class ClassifierCapabilityService {
  constructor(private readonly domainRegistry: DomainRegistryService) {}

  /** Materialize one immutable domain-capability snapshot for classification. */
  getSnapshot(
    request?: DomainAvailabilityRequest,
  ): ClassifierCapabilitySnapshot {
    return {
      domainCapabilities: this.domainRegistry.getSnapshot(request).capabilities,
    };
  }
}
