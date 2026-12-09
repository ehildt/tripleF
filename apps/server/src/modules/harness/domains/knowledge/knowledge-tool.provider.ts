import { Inject, Injectable } from '@nestjs/common';
import {
  createEncyclopediaReadTool,
  createEncyclopediaSearchTool,
} from '@triplef/agent/tools';
import type { ToolSet } from 'ai';

import type { MemoryClientConfig } from '../../../memory-client/configs/memory-client-config.adapter.js';
import { MEMORY_CLIENT_CONFIG } from '../../../memory-client/constants/memory-client.constants.js';
import { MemoryEncyclopediaService } from '../../../memory-client/services/memory-encyclopedia.service.js';
import type { ExecutableToolName } from '../registry/domain-definition.model.js';

import { KNOWLEDGE_DOMAIN_DEFINITION } from './knowledge.definition.js';

/** Constructs the Knowledge tools from the memory application's explicit enablement. */
@Injectable()
export class KnowledgeToolProvider {
  constructor(
    private readonly memoryEncyclopedia: MemoryEncyclopediaService,
    @Inject(MEMORY_CLIENT_CONFIG)
    private readonly memoryConfig: MemoryClientConfig,
  ) {}

  /** Build the encyclopedia search/read pair without global partition scope. */
  createTools(): ToolSet {
    if (!this.memoryConfig.enabled) return {};

    return {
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
    };
  }

  /** Derive available names from the actual constructible Knowledge tools. */
  getAvailableToolNames(): ExecutableToolName[] {
    const tools = this.createTools();
    return KNOWLEDGE_DOMAIN_DEFINITION.tools.filter((name) =>
      Boolean(tools[name]),
    );
  }
}
