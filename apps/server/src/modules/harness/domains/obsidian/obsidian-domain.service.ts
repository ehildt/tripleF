import { Injectable } from '@nestjs/common';

import { ProviderOverridesService } from '../../../provider-overrides/services/provider-overrides.service.js';
import type { DomainAvailability } from '../registry/domain-availability.model.js';
import type { DomainAvailabilityRequest } from '../registry/domain-availability.model.js';
import type { DomainRegistration } from '../registry/domain-worker.model.js';

import { OBSIDIAN_DOMAIN_DEFINITION } from './obsidian.definition.js';

/** Registers opt-in Obsidian ownership while typed side-effect execution remains in 1D. */
@Injectable()
export class ObsidianDomainService implements DomainRegistration {
  readonly definition = OBSIDIAN_DOMAIN_DEFINITION;

  constructor(private readonly providerOverrides: ProviderOverridesService) {}

  /** Advertise Obsidian only when its complete provider configuration is enabled. */
  resolveAvailability(request?: DomainAvailabilityRequest): DomainAvailability {
    const config = this.providerOverrides.getConfig().obsidian;
    const enabled = Boolean(config?.enabled && config.baseUrl && config.apiKey);
    return {
      enabled,
      subscriptionEnabled:
        enabled && request?.filters?.obsidianAutoSave === true,
      toolNames: enabled ? this.definition.tools : [],
      ...(enabled ? {} : { reason: 'missing-credentials' as const }),
    };
  }
}
