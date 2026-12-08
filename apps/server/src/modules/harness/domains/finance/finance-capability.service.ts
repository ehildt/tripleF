import { Injectable } from '@nestjs/common';

import { EodhdDiscoveryService } from '../../../provider-overrides/services/eodhd-discovery.service.js';
import { ProviderOverridesService } from '../../../provider-overrides/services/provider-overrides.service.js';
import type { ExecutableToolName } from '../registry/domain-definition.model.js';

import { EODHD_TOOL_ENDPOINTS } from './helpers/eodhd-tool-endpoints.constant.js';
import { filterEodhdToolsByCapabilities } from './helpers/filter-eodhd-tools-by-capabilities.helper.js';
import { FINANCE_DOMAIN_DEFINITION } from './finance.definition.js';

/** Resolve Finance tool availability from the cached EODHD account capabilities. */
@Injectable()
export class FinanceCapabilityService {
  constructor(
    private readonly providerOverrides: ProviderOverridesService,
    private readonly eodhdDiscovery: EodhdDiscoveryService,
  ) {}

  /** Resolve configured EODHD tools and remove unavailable account endpoints. */
  getEnabledToolNames(): ExecutableToolName[] {
    const config = this.providerOverrides.getConfig().eodhd;
    if (!config?.enabled || !config.apiKey) return [];
    const configured = FINANCE_DOMAIN_DEFINITION.tools.filter((toolName) => {
      const endpoint = EODHD_TOOL_ENDPOINTS[toolName];
      return endpoint ? config[endpoint]?.enabled === true : false;
    });
    const available = new Set(this.filterAvailableTools([...configured]));
    return configured.filter((toolName) => available.has(toolName));
  }

  /** Remove Finance tools whose required endpoint is known to be unavailable. */
  filterAvailableTools(toolNames: string[]): string[] {
    return filterEodhdToolsByCapabilities(
      toolNames,
      this.eodhdDiscovery.getCached(),
    );
  }
}
