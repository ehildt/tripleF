import { Injectable } from '@nestjs/common';
import {
  createBrightDataPlacesSearch,
  createSerperBusinessReviewsSearch,
  createSerperPlacesSearch,
  type ToolDependencies,
  withSummary,
} from '@triplef/agent/tools';
import type { ToolSet } from 'ai';

import { ProviderOverridesService } from '../../../provider-overrides/services/provider-overrides.service.js';
import type { ExecutableToolName } from '../registry/domain-definition.model.js';
import type { DomainUnitContext } from '../registry/domain-unit-context.model.js';

import { PLACES_DOMAIN_DEFINITION } from './places.definition.js';

/** Constructs only Places-owned location and review discovery tools. */
@Injectable()
export class PlacesToolProvider {
  constructor(private readonly providerOverrides: ProviderOverridesService) {}

  /** Build Places tools with the isolated unit's language fallback. */
  createTools(ctx?: DomainUnitContext): ToolSet {
    const config = this.providerOverrides.getConfig();
    const deps: ToolDependencies = {
      getLiveConfig: () => this.providerOverrides.getConfig(),
      defaultLang: ctx?.language,
    };

    const tools: ToolSet = {};

    if (config.serper.enabled && config.serper.apiKey) {
      if (config.serper.places.enabled)
        tools.serperPlacesSearch = withSummary(createSerperPlacesSearch(deps));

      if (config.serper.reviews.enabled)
        tools.serperBusinessReviewsSearch = withSummary(
          createSerperBusinessReviewsSearch(deps),
        );
    }

    if (
      config.brightData.enabled &&
      config.brightData.apiKey &&
      config.brightData.serpZone &&
      config.brightData.places.enabled
    )
      tools.brightDataPlacesSearch = withSummary(
        createBrightDataPlacesSearch(deps),
      );

    return tools;
  }

  /** Derive availability from actual Places tool construction. */
  getAvailableToolNames(): ExecutableToolName[] {
    const tools = this.createTools();
    return (PLACES_DOMAIN_DEFINITION.tools ?? []).filter((name) =>
      Boolean(tools[name]),
    );
  }
}
