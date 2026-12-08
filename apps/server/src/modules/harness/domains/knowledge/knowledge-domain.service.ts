import { Inject, Injectable } from '@nestjs/common';

import type { MemoryClientConfig } from '../../../memory-client/configs/memory-client-config.adapter.js';
import { MEMORY_CLIENT_CONFIG } from '../../../memory-client/constants/memory-client.constants.js';
import type { DomainAvailability } from '../registry/domain-availability.model.js';
import type { DomainRegistration } from '../registry/domain-worker.model.js';

import { KNOWLEDGE_DOMAIN_DEFINITION } from './knowledge.definition.js';

/** Registers encyclopedia tools; structured typed execution remains a 1D migration. */
@Injectable()
export class KnowledgeDomainService implements DomainRegistration {
  readonly definition = KNOWLEDGE_DOMAIN_DEFINITION;

  constructor(
    @Inject(MEMORY_CLIENT_CONFIG)
    private readonly memoryConfig: MemoryClientConfig,
  ) {}

  /** Knowledge owns encyclopedia enablement instead of inheriting a recall-tool gate. */
  resolveAvailability(): DomainAvailability {
    return {
      enabled: this.memoryConfig.enabled,
      toolNames: this.memoryConfig.enabled ? this.definition.tools : [],
      ...(this.memoryConfig.enabled ? {} : { reason: 'disabled' as const }),
    };
  }
}
