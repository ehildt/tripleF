import { Injectable } from '@nestjs/common';

import type { DomainAvailability } from '../registry/domain-availability.model.js';
import type { DomainRegistration } from '../registry/domain-worker.model.js';

import { VISION_DOMAIN_DEFINITION } from './vision.definition.js';

/** Registers Vision ownership while its deliberate 1D runtime migration remains disabled. */
@Injectable()
export class VisionDomainService implements DomainRegistration {
  readonly definition = VISION_DOMAIN_DEFINITION;

  /** Keep Vision out of prompting and activation until the typed worker exists. */
  resolveAvailability(): DomainAvailability {
    return { enabled: false, toolNames: [], reason: 'pending-migration' };
  }
}
