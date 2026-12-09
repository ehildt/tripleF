import { Inject, Injectable } from '@nestjs/common';
import {
  createMemoryCognitionDeleteTool,
  createMemoryCognitionForgetTool,
  createMemoryPartitionDeleteTool,
  createMemoryPartitionRecallTool,
  type MemoryToolScope,
} from '@triplef/agent/tools';
import type { ToolSet } from 'ai';

import type { MemoryClientConfig } from '../../../memory-client/configs/memory-client-config.adapter.js';
import { MEMORY_CLIENT_CONFIG } from '../../../memory-client/constants/memory-client.constants.js';
import { MemoryCognitionService } from '../../../memory-client/services/memory-cognition.service.js';
import { MemoryPartitionRecordsService } from '../../../memory-client/services/memory-partition-records.service.js';
import type { ExecutableToolName } from '../registry/domain-definition.model.js';
import type { DomainUnitContext } from '../registry/domain-unit-context.model.js';

import { MEMORY_DOMAIN_DEFINITION } from './memory.definition.js';

/** Constructs only the Memory tools enabled for the current isolated scope. */
@Injectable()
export class MemoryToolProvider {
  constructor(
    private readonly memoryRecords: MemoryPartitionRecordsService,
    private readonly memoryCognition: MemoryCognitionService,
    @Inject(MEMORY_CLIENT_CONFIG)
    private readonly memoryConfig: MemoryClientConfig,
  ) {}

  /** Build scoped Memory tools; availability construction performs no provider calls. */
  createTools(ctx?: DomainUnitContext): ToolSet {
    if (!this.memoryConfig.enabled) return {};

    const requestId = ctx?.requestId ?? 'availability';
    const memoryPartition = ctx?.memoryPartition ?? ctx?.sessionId ?? requestId;

    const scope: MemoryToolScope = {
      memoryPartition,
      memoryCognition:
        ctx?.memoryCognition ??
        ctx?.memoryPartition ??
        ctx?.sessionId ??
        requestId,
      sessionId: ctx?.sessionId,
      conversationId: ctx?.filters.conversationId,
      requestId,
    };

    return {
      'memory-partition-recall': createMemoryPartitionRecallTool({
        scope,
        searchByText: (input) => this.memoryRecords.searchByText(input),
      }),
      'memory-partition-delete': createMemoryPartitionDeleteTool({
        scope,
        deleteRecords: (input) => this.memoryRecords.deleteRecords(input),
      }),
      'memory-cognition-delete': createMemoryCognitionDeleteTool({
        scope,
        deleteCognitionRecords: (input) =>
          this.memoryCognition.deleteCognitionRecords(input),
      }),
      'memory-cognition-forget': createMemoryCognitionForgetTool({
        scope,
        deleteCognition: (partition) =>
          this.memoryCognition.deleteCognition(partition),
      }),
    };
  }

  /** Build the non-mutating Memory lane shared by recall and Research inheritance. */
  createReadOnlyTools(ctx?: DomainUnitContext): ToolSet {
    const recall = this.createTools(ctx)['memory-partition-recall'];
    return recall ? { 'memory-partition-recall': recall } : {};
  }

  /** Derive available names from the same scoped tool construction used at execution. */
  getAvailableToolNames(): ExecutableToolName[] {
    const tools = this.createTools();
    return MEMORY_DOMAIN_DEFINITION.tools.filter((name) =>
      Boolean(tools[name]),
    );
  }
}
