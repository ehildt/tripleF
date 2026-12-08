import { Injectable } from '@nestjs/common';

import { EodhdDiscoveryService } from '../../../provider-overrides/services/eodhd-discovery.service.js';

import { filterEodhdToolsByCapabilities } from './helpers/filter-eodhd-tools-by-capabilities.helper.js';

/** Resolve Finance tool availability from the cached EODHD account capabilities. */
@Injectable()
export class FinanceCapabilityService {
  constructor(private readonly eodhdDiscovery: EodhdDiscoveryService) {}

  /** Remove Finance tools whose required endpoint is known to be unavailable. */
  filterAvailableTools(toolNames: string[]): string[] {
    return filterEodhdToolsByCapabilities(
      toolNames,
      this.eodhdDiscovery.getCached(),
    );
  }
}
