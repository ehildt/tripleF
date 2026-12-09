import { Injectable } from '@nestjs/common';
import {
  createBrightDataShoppingSearch,
  createSerperShoppingSearch,
  type ToolDependencies,
  withSummary,
} from '@triplef/agent/tools';
import type { ToolSet } from 'ai';

import { ProviderOverridesService } from '../../../provider-overrides/services/provider-overrides.service.js';
import type { ExecutableToolName } from '../registry/domain-definition.model.js';
import type { DomainUnitContext } from '../registry/domain-unit-context.model.js';

import { COMMERCE_DOMAIN_DEFINITION } from './commerce.definition.js';

/** Constructs only Commerce-owned shopping discovery tools. */
@Injectable()
export class CommerceToolProvider {
  constructor(private readonly providerOverrides: ProviderOverridesService) {}

  /** Build Commerce tools with the isolated unit's language fallback. */
  createTools(ctx?: DomainUnitContext): ToolSet {
    const config = this.providerOverrides.getConfig();
    const deps: ToolDependencies = {
      getLiveConfig: () => this.providerOverrides.getConfig(),
      defaultLang: ctx?.language,
    };

    const tools: ToolSet = {};

    if (
      config.serper.enabled &&
      config.serper.apiKey &&
      config.serper.shopping.enabled
    )
      tools.serperShoppingSearch = withSummary(
        createSerperShoppingSearch(deps),
      );

    if (
      config.brightData.enabled &&
      config.brightData.apiKey &&
      config.brightData.serpZone &&
      config.brightData.shopping.enabled
    )
      tools.brightDataShoppingSearch = withSummary(
        createBrightDataShoppingSearch(deps),
      );

    return tools;
  }

  /** Derive availability from actual Commerce tool construction. */
  getAvailableToolNames(): ExecutableToolName[] {
    const tools = this.createTools();
    return (COMMERCE_DOMAIN_DEFINITION.tools ?? []).filter((name) =>
      Boolean(tools[name]),
    );
  }
}
