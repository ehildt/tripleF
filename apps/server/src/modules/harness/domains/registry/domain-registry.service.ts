import { Inject, Injectable } from '@nestjs/common';

import type { DomainCapability } from '../../helpers/planning/domain-capability.model.js';

import type { ExecutableToolName } from './domain-definition.model.js';
import { DOMAIN_REGISTRATIONS } from './domain-registry.constant.js';
import type {
  DomainRegistrySnapshot,
  ResolvedDomainWorker,
  ResolveDomainWorkerParams,
} from './domain-registry.service.types.js';
import type { DomainRegistration } from './domain-worker.model.js';

/** Resolves the declarative domain catalog independently from executable step registries. */
@Injectable()
export class DomainRegistryService {
  private readonly registrations: readonly DomainRegistration[];

  constructor(
    @Inject(DOMAIN_REGISTRATIONS)
    registrations: readonly DomainRegistration[],
  ) {
    const domains = new Set<string>();
    for (const registration of registrations) {
      if (domains.has(registration.definition.domain)) {
        throw new Error(
          `Duplicate domain registration: ${registration.definition.domain}`,
        );
      }
      domains.add(registration.definition.domain);
    }
    this.registrations = Object.freeze([...registrations]);
  }

  /** Materialize one effective capability and availability snapshot. */
  getSnapshot(
    request?: ResolveDomainWorkerParams['request'],
  ): DomainRegistrySnapshot {
    const registrations = this.registrations.map((registration) => ({
      registration,
      availability: registration.resolveAvailability(request),
    }));
    const capabilities: DomainCapability[] = [];
    const enabledToolNames = new Set<ExecutableToolName>();

    for (const { registration, availability } of registrations) {
      if (!availability.enabled) continue;
      for (const toolName of availability.toolNames) {
        enabledToolNames.add(toolName);
      }
      const { activation } = registration.definition;
      if (activation === 'classifier' || activation === 'both') {
        capabilities.push(
          activation === 'both' && availability.subscriptionEnabled === false
            ? { ...registration.definition, activation: 'classifier' }
            : registration.definition,
        );
      }
    }

    return Object.freeze({
      capabilities: Object.freeze(capabilities),
      enabledToolNames: Object.freeze([...enabledToolNames]),
      registrations: Object.freeze(registrations),
    });
  }

  /** Resolve an enabled, activation-compatible, genuinely executable worker. */
  resolveWorker(params: ResolveDomainWorkerParams): ResolvedDomainWorker {
    const registration = this.registrations.find(
      ({ definition }) => definition.domain === params.domain,
    );
    if (!registration) {
      throw new Error(`Unknown domain: ${params.domain}`);
    }

    const { activation } = registration.definition;
    const activationMatches =
      activation === params.activation ||
      (activation === 'both' && params.activation !== 'parent');
    if (!activationMatches) {
      throw new Error(
        `Domain ${params.domain} cannot be activated by ${params.activation}`,
      );
    }

    const availability = registration.resolveAvailability(params.request);
    if (!availability.enabled) {
      throw new Error(
        `Domain ${params.domain} is disabled${availability.reason ? `: ${availability.reason}` : ''}`,
      );
    }
    if (
      params.activation === 'subscription' &&
      availability.subscriptionEnabled === false
    ) {
      throw new Error(
        `Domain ${params.domain} subscriptions are disabled by request policy`,
      );
    }
    if (!registration.execute) {
      throw new Error(
        `Domain ${params.domain} has no executable worker; typed migration is pending`,
      );
    }
    return registration as ResolvedDomainWorker;
  }
}
