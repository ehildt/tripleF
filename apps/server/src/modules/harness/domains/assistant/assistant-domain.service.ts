import { Injectable } from '@nestjs/common';

import type { DomainAvailability } from '../registry/domain-availability.model.js';
import type { DomainRegistration } from '../registry/domain-worker.model.js';

import { ASSISTANT_DOMAIN_DEFINITION } from './assistant.definition.js';

/** Registers the parent-owned primary Assistant without exposing it to classifier activation. */
@Injectable()
export class AssistantDomainService implements DomainRegistration {
  readonly definition = ASSISTANT_DOMAIN_DEFINITION;

  /** The primary Assistant is always available for parent composition. */
  resolveAvailability(): DomainAvailability {
    return { enabled: true, toolNames: [] };
  }
}
