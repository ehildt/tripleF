import type { MemoryResult } from '@triplef/agent/schemas';
import type { MemoryPartitionRecallToolResult } from '@triplef/agent/tools';
import type { ToolResult } from '@triplef/ai-sdk';

import type { MemoryMutationEnvelope } from './map-memory-result.helper.types.js';

type MemoryMutationOperation = MemoryResult['mutations'][number]['operation'];

const MEMORY_MUTATION_OPERATION_BY_TOOL_NAME: Readonly<
  Record<string, MemoryMutationOperation | undefined>
> = {
  'memory-partition-delete': 'partition-delete',
  'memory-cognition-delete': 'cognition-delete',
  'memory-cognition-forget': 'cognition-forget',
};

/** Map structured Memory tool envelopes without reading presentation prose. */
export function mapMemoryResult(
  toolResults: readonly ToolResult[],
): MemoryResult {
  const facts: MemoryResult['facts'] = [];
  const mutations: MemoryResult['mutations'] = [];

  for (const toolResult of toolResults) {
    if (toolResult.toolName === 'memory-partition-recall') {
      const recall = toolResult.result as MemoryPartitionRecallToolResult;

      if (!Array.isArray(recall.hits))
        throw new Error('Memory recall returned an invalid structured result');

      facts.push(
        ...recall.hits.map((hit) => ({
          id: hit.id,
          text: hit.text,
          ...(hit.score === undefined ? {} : { score: hit.score }),
          ...(hit.path ? { path: hit.path } : {}),
          ...(hit.createdAt ? { createdAt: hit.createdAt } : {}),
        })),
      );
      continue;
    }

    const operation =
      MEMORY_MUTATION_OPERATION_BY_TOOL_NAME[toolResult.toolName];
    if (!operation) continue;
    const outcome = toolResult.result as MemoryMutationEnvelope;
    if (outcome.error) throw new Error(outcome.error);
    if ((outcome.deleted ?? 0) > 0)
      mutations.push({ operation, status: 'completed' });
  }

  return { facts, mutations };
}
