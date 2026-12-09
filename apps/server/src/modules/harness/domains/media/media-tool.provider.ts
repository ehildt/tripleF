import { Injectable } from '@nestjs/common';
import { type ToolDependencies } from '@triplef/agent/tools';
import type { ToolSet } from 'ai';

import { ProviderOverridesService } from '../../../provider-overrides/services/provider-overrides.service.js';
import type { ExecutableToolName } from '../registry/domain-definition.model.js';
import type { DomainUnitContext } from '../registry/domain-unit-context.model.js';

import { createBrightDataMediaTools } from './helpers/create-bright-data-media-tools.helper.js';
import { createSerperMediaTools } from './helpers/create-serper-media-tools.helper.js';
import { createYoutubeMediaTools } from './helpers/create-youtube-media-tools.helper.js';
import { MEDIA_DOMAIN_DEFINITION } from './media.definition.js';

/** Constructs only Media-owned image and video discovery tools. */
@Injectable()
export class MediaToolProvider {
  constructor(private readonly providerOverrides: ProviderOverridesService) {}

  /** Build the Media tool set with the isolated unit's language fallback. */
  createTools(ctx?: DomainUnitContext): ToolSet {
    const config = this.providerOverrides.getConfig();
    const deps: ToolDependencies = {
      getLiveConfig: () => this.providerOverrides.getConfig(),
      defaultLang: ctx?.language,
    };

    return {
      ...createSerperMediaTools(config.serper, deps),
      ...createBrightDataMediaTools(config.brightData, deps),
      ...createYoutubeMediaTools(config.youtube, deps),
    };
  }

  /** Derive availability from actual Media tool construction. */
  getAvailableToolNames(): ExecutableToolName[] {
    const tools = this.createTools();
    return (MEDIA_DOMAIN_DEFINITION.tools ?? []).filter((name) =>
      Boolean(tools[name]),
    );
  }
}
