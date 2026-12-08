import { Inject, Injectable } from '@nestjs/common';

import type { MemoryClientConfig } from '../../../memory-client/configs/memory-client-config.adapter.js';
import { MEMORY_CLIENT_CONFIG } from '../../../memory-client/constants/memory-client.constants.js';
import type { DomainAvailability } from '../registry/domain-availability.model.js';
import type { DomainRegistration } from '../registry/domain-worker.model.js';

import { MEMORY_DOMAIN_DEFINITION } from './memory.definition.js';

/** Registers scoped Memory policy; typed execution waits for structured tool results. */
@Injectable()
export class MemoryDomainService implements DomainRegistration {
  readonly definition = MEMORY_DOMAIN_DEFINITION;

  constructor(
    @Inject(MEMORY_CLIENT_CONFIG)
    private readonly memoryConfig: MemoryClientConfig,
  ) {}

  /** Memory tools are enabled only by the explicit memory application flag. */
  resolveAvailability(): DomainAvailability {
    return {
      enabled: this.memoryConfig.enabled,
      toolNames: this.memoryConfig.enabled ? this.definition.tools : [],
      ...(this.memoryConfig.enabled ? {} : { reason: 'disabled' as const }),
    };
  }
}
