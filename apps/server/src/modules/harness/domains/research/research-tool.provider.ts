import { Injectable } from '@nestjs/common';
import {
  createWebFetchTool,
  type ToolDependencies,
  withSummary,
} from '@triplef/agent/tools';
import type { ToolSet } from 'ai';

import { ProviderOverridesService } from '../../../provider-overrides/services/provider-overrides.service.js';
import { KnowledgeToolProvider } from '../knowledge/knowledge-tool.provider.js';
import { MemoryToolProvider } from '../memory/memory-tool.provider.js';
import type { ExecutableToolName } from '../registry/domain-definition.model.js';
import type { DomainUnitContext } from '../registry/domain-unit-context.model.js';

import { createBrightDataResearchTools } from './helpers/create-bright-data-research-tools.helper.js';
import { createSerperResearchTools } from './helpers/create-serper-research-tools.helper.js';
import { RESEARCH_DOMAIN_DEFINITION } from './research.definition.js';

/** Constructs Research-owned search/scrape tools and explicitly declared shared tools. */
@Injectable()
export class ResearchToolProvider {
  constructor(
    private readonly providerOverrides: ProviderOverridesService,
    private readonly memoryTools: MemoryToolProvider,
    private readonly knowledgeTools: KnowledgeToolProvider,
  ) {}

  /** Build only Research's declared owned and inherited tool vocabulary. */
  createTools(ctx?: DomainUnitContext): ToolSet {
    const config = this.providerOverrides.getConfig();
    const deps: ToolDependencies = {
      getLiveConfig: () => this.providerOverrides.getConfig(),
      defaultLang: ctx?.language,
    };

    const tools: ToolSet = {
      ...createSerperResearchTools(config.serper, deps),
      ...createBrightDataResearchTools(config.brightData, deps),
    };

    const shared: ToolSet = {
      webFetch: withSummary(createWebFetchTool()),
      ...this.memoryTools.createReadOnlyTools(ctx),
      ...this.knowledgeTools.createTools(),
    };

    for (const name of RESEARCH_DOMAIN_DEFINITION.inheritedTools ?? [])
      if (shared[name]) tools[name] = shared[name];

    return tools;
  }

  /** Derive available names from the same domain-scoped construction used at execution. */
  getAvailableToolNames(): ExecutableToolName[] {
    const tools = this.createTools();
    return [
      ...(RESEARCH_DOMAIN_DEFINITION.tools ?? []),
      ...(RESEARCH_DOMAIN_DEFINITION.inheritedTools ?? []),
    ].filter((name) => Boolean(tools[name]));
  }
}
