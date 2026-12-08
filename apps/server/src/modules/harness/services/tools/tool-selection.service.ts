import { Inject, Injectable } from '@nestjs/common';
import { ENCYCLOPEDIA_TOOL_NAMES } from '@triplef/agent/schemas';
import { createEncyclopediaReadTool } from '@triplef/agent/tools';
import { createEncyclopediaSearchTool } from '@triplef/agent/tools';
import { createMemoryCognitionDeleteTool } from '@triplef/agent/tools';
import { createMemoryCognitionForgetTool } from '@triplef/agent/tools';
import { createMemoryPartitionDeleteTool } from '@triplef/agent/tools';
import { createMemoryPartitionRecallTool } from '@triplef/agent/tools';
import { type MemoryToolScope } from '@triplef/agent/tools';
import { type ToolWithSummary } from '@triplef/agent/tools';
import { CoreLoggerService } from '@triplef/core-logger';
import type { ToolSet } from 'ai';

import type { MemoryClientConfig } from '../../../memory-client/configs/memory-client-config.adapter.js';
import { MEMORY_CLIENT_CONFIG } from '../../../memory-client/constants/memory-client.constants.js';
import { MemoryCognitionService } from '../../../memory-client/services/memory-cognition.service.js';
import { MemoryEncyclopediaService } from '../../../memory-client/services/memory-encyclopedia.service.js';
import { MemoryPartitionRecordsService } from '../../../memory-client/services/memory-partition-records.service.js';
import { ProviderOverridesService } from '../../../provider-overrides/services/provider-overrides.service.js';
import type { ProviderOverridesSnapshot } from '../../../provider-overrides/services/provider-overrides.service.types.js';
import { StockHistoryService } from '../../../stock-data/services/stock-history.service.js';
import type { ExecutableToolName } from '../../domains/registry/domain-definition.model.js';
import { createEnabledTools } from '../../tools/sources/create-enabled-tools.js';
import type {
  AlwaysOnToolName,
  DomainToolSelectionParams,
  ToolEventHandler,
} from '../tools/tool-selection.service.types.js';

@Injectable()
export class ToolSelectionService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly providerOverrides: ProviderOverridesService,
    private readonly stockHistory: StockHistoryService,
    private readonly memoryRecords: MemoryPartitionRecordsService,
    private readonly memoryCognition: MemoryCognitionService,
    private readonly memoryEncyclopedia: MemoryEncyclopediaService,
    @Inject(MEMORY_CLIENT_CONFIG)
    private readonly memoryConfig: MemoryClientConfig,
  ) {}

  private get liveConfig(): ProviderOverridesSnapshot {
    return this.providerOverrides.getConfig();
  }

  getDefaultTools(
    model?: string,
    notify?: (event: string, data?: unknown) => void,
    enabledVariants?: string[],
    defaultLang?: string,
    memoryScope?: MemoryToolScope,
  ): ToolSet {
    const tools = createEnabledTools(
      {
        getLiveConfig: () => this.liveConfig,
        model,
        notify,
        defaultLang,
        getOrFetchHistory: (ticker, from, to) =>
          this.stockHistory.getHistory(ticker, from, to),
      },
      enabledVariants,
    );
    // Memory tools are agentic: the partition recall/delete pair and the
    // cognition delete/forget pair are offered only when the memory feature
    // is enabled AND a partition scope is threaded from the turn. There are
    // no remember tools in the wave — writes are the judged vectorize
    // pipeline's call, made after the turn with its gathered data in hand.
    const memoryTools: ToolSet =
      memoryScope && this.memoryConfig.enabled
        ? {
            'memory-partition-recall': createMemoryPartitionRecallTool({
              scope: memoryScope,
              searchByText: (input) => this.memoryRecords.searchByText(input),
            }),
            'memory-partition-delete': createMemoryPartitionDeleteTool({
              scope: memoryScope,
              deleteRecords: (input) => this.memoryRecords.deleteRecords(input),
            }),
            'memory-cognition-delete': createMemoryCognitionDeleteTool({
              scope: memoryScope,
              deleteCognitionRecords: (input) =>
                this.memoryCognition.deleteCognitionRecords(input),
            }),
            'memory-cognition-forget': createMemoryCognitionForgetTool({
              scope: memoryScope,
              deleteCognition: (partition) =>
                this.memoryCognition.deleteCognition(partition),
            }),
          }
        : {};
    // The encyclopedia pair is ALWAYS offered when memory is enabled — never
    // classifier-picked: the model itself decides when to consult the
    // knowledge base (chained after the memory probe) and when a document
    // deep-dive beats a live fetch. Global knowledge — no partition scope.
    const encyclopediaTools: ToolSet = this.memoryConfig.enabled
      ? {
          'encyclopedia-search': createEncyclopediaSearchTool({
            search: ({ text, url, domain, limit }) =>
              this.memoryEncyclopedia.searchEncyclopedia({
                query: text,
                url,
                domain,
                limit,
              }),
          }),
          'encyclopedia-read': createEncyclopediaReadTool({
            readDocument: (input) =>
              this.memoryEncyclopedia.readEncyclopediaDocument(input),
          }),
        }
      : {};
    return {
      ...tools,
      ...memoryTools,
      ...encyclopediaTools,
    };
  }

  /**
   * Tool names force-included in every execute wave when memory is enabled —
   * the model's own knowledge-base probe, offered regardless of the picked
   * intent so it can consult the encyclopedia on any turn.
   */
  getAlwaysOnToolNames(): AlwaysOnToolName[] {
    return this.memoryConfig.enabled ? [...ENCYCLOPEDIA_TOOL_NAMES] : [];
  }

  selectToolsByName(
    names: ExecutableToolName[],
    notify?: (event: string, data?: unknown) => void,
    onToolEvent?: ToolEventHandler,
    enabledVariants?: string[],
    defaultLang?: string,
    memoryScope?: MemoryToolScope,
  ): ToolSet {
    const all = this.getDefaultTools(
      undefined,
      notify,
      enabledVariants,
      defaultLang,
      memoryScope,
    );
    const picked: ToolSet = {};

    for (const name of names) {
      const tool = this.resolveTool(all, name, onToolEvent);
      if (tool) picked[name] = tool;
    }

    return picked;
  }

  /** Select only enabled tools declared by the domain or its explicit shared inheritance. */
  selectDomainTools(params: DomainToolSelectionParams): ToolSet {
    const allowed = new Set<ExecutableToolName>([
      ...(params.definition.tools ?? []),
      ...(params.definition.inheritedTools ?? []),
    ]);
    const all = this.getDefaultTools(
      undefined,
      params.notify,
      params.enabledVariants,
      params.defaultLang,
      params.memoryScope,
    );
    const picked: ToolSet = {};

    for (const name of params.enabledToolNames) {
      if (!allowed.has(name)) {
        throw new Error(
          `Tool "${name}" is not declared for domain "${params.definition.domain}"`,
        );
      }
      if (!all[name]) {
        throw new Error(
          `Tool "${name}" is unavailable for domain "${params.definition.domain}"`,
        );
      }
      const tool = this.resolveTool(all, name, params.onToolEvent);
      if (tool) picked[name] = tool;
    }

    return picked;
  }

  private resolveTool(
    all: ToolSet,
    name: ExecutableToolName,
    onToolEvent?: ToolEventHandler,
  ): ToolWithSummary | undefined {
    const original = all[name];
    if (!original) {
      this.logMissingTool(name);
      return undefined;
    }

    if (!original.execute || !onToolEvent) return original;

    return this.wrapToolWithEvents(original, name, onToolEvent);
  }

  private logMissingTool(name: ExecutableToolName): void {
    if (name)
      this.logger.warn(ToolSelectionService.name, {
        msg: `Tool "${name}" not found — skipping`,
      });
  }

  private wrapToolWithEvents(
    tool: ToolWithSummary,
    name: ExecutableToolName,
    onToolEvent: ToolEventHandler,
  ): ToolWithSummary {
    const originalExecute = tool.execute;
    if (!originalExecute) return tool;

    return {
      ...tool,
      execute: async (args, options) => {
        onToolEvent({ name, input: args, status: 'start' });

        try {
          const result = await originalExecute(args, options);
          onToolEvent({
            name,
            status: 'done',
            result: this.summarizeToolResult(tool, result),
          });
          return result;
        } catch (err) {
          onToolEvent({ name, status: 'error' });
          throw err;
        }
      },
    };
  }

  private summarizeToolResult(
    tool: ToolWithSummary,
    result: unknown,
  ): Record<string, unknown> {
    const data = result as Record<string, unknown> | undefined;
    if (!data || data.error) return { error: data?.error ?? 'unknown' };
    return tool.summarize?.(data) ?? {};
  }
}
