import { Inject, Injectable } from '@nestjs/common';

import type { MemoryClientConfig } from '../../../memory-client/configs/memory-client-config.adapter.js';
import { MEMORY_CLIENT_CONFIG } from '../../../memory-client/constants/memory-client.constants.js';
import { ProviderOverridesService } from '../../../provider-overrides/services/provider-overrides.service.js';
import { getEnabledToolNames } from '../../helpers/tools/get-enabled-tool-names.helper.js';
import { FinanceCapabilityService } from '../finance/finance-capability.service.js';

import { getEnabledDomainCapabilities } from './helpers/get-enabled-domain-capabilities.helper.js';
import type { ClassifierCapabilitySnapshot } from './classifier-capability.service.types.js';

/** Compose provider, integration, memory, and domain policy for one classifier snapshot. */
@Injectable()
export class ClassifierCapabilityService {
  constructor(
    private readonly providerOverrides: ProviderOverridesService,
    private readonly financeCapabilities: FinanceCapabilityService,
    @Inject(MEMORY_CLIENT_CONFIG)
    private readonly memoryConfig: MemoryClientConfig,
  ) {}

  /** Resolve the only capability snapshot used by prompting, parsing, and compilation. */
  getSnapshot(): ClassifierCapabilitySnapshot {
    const configuredTools = getEnabledToolNames(
      this.providerOverrides.getConfig(),
      this.memoryConfig.enabled,
    );
    const enabledToolNames =
      this.financeCapabilities.filterAvailableTools(configuredTools);
    return {
      enabledToolNames,
      domainCapabilities: getEnabledDomainCapabilities(enabledToolNames),
    };
  }
}
