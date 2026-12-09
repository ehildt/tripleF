import { Injectable } from '@nestjs/common';
import type { ObsidianOperation } from '@triplef/agent/schemas';
import {
  createObsidianCreateNoteTool,
  createObsidianDeleteNoteTool,
  createObsidianOpenNoteTool,
  createObsidianReadNoteTool,
  createObsidianSearchNotesTool,
  createObsidianUpdateNoteTool,
  summarizeObsidianResult,
  type ToolDependencies,
  withSummary,
} from '@triplef/agent/tools';
import type { ToolSet } from 'ai';

import { ProviderOverridesService } from '../../../provider-overrides/services/provider-overrides.service.js';
import type { ExecutableToolName } from '../registry/domain-definition.model.js';
import type { DomainUnitContext } from '../registry/domain-unit-context.model.js';

import { getObsidianCurationToolNames } from './helpers/get-obsidian-curation-tool-names.helper.js';
import { OBSIDIAN_DOMAIN_DEFINITION } from './obsidian.definition.js';

/** Constructs Obsidian tools only for a complete, explicitly enabled integration. */
@Injectable()
export class ObsidianToolProvider {
  constructor(private readonly providerOverrides: ProviderOverridesService) {}

  /** Build the available vault tools with the isolated unit's language fallback. */
  createTools(ctx?: DomainUnitContext): ToolSet {
    const config = this.providerOverrides.getConfig().obsidian;
    if (!config?.enabled || !config.baseUrl || !config.apiKey) return {};

    const deps: ToolDependencies = {
      getLiveConfig: () => this.providerOverrides.getConfig(),
      defaultLang: ctx?.language,
    };

    return {
      obsidianSearchNotes: withSummary(
        createObsidianSearchNotesTool(deps),
        summarizeObsidianResult,
      ),
      obsidianReadNote: withSummary(
        createObsidianReadNoteTool(deps),
        summarizeObsidianResult,
      ),
      obsidianCreateNote: withSummary(
        createObsidianCreateNoteTool(deps),
        summarizeObsidianResult,
      ),
      obsidianUpdateNote: withSummary(
        createObsidianUpdateNoteTool(deps),
        summarizeObsidianResult,
      ),
      obsidianDeleteNote: withSummary(
        createObsidianDeleteNoteTool(deps),
        summarizeObsidianResult,
      ),
      obsidianOpenNote: withSummary(
        createObsidianOpenNoteTool(deps),
        summarizeObsidianResult,
      ),
    };
  }

  /** Construct only tools granted by the validated Obsidian task input. */
  createOperationTools(
    ctx: DomainUnitContext,
    operations: readonly ObsidianOperation[],
  ): ToolSet {
    const available = this.createTools(ctx);
    const tools: ToolSet = {};
    for (const name of getObsidianCurationToolNames(operations))
      if (available[name]) tools[name] = available[name];

    return tools;
  }

  /** Derive availability from actual complete-integration tool construction. */
  getAvailableToolNames(): ExecutableToolName[] {
    const tools = this.createTools();
    return OBSIDIAN_DOMAIN_DEFINITION.tools.filter((name) =>
      Boolean(tools[name]),
    );
  }
}
