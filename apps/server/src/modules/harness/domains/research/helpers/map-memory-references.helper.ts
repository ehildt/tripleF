import type { MemoryPartitionRecallToolResult } from '@triplef/agent/tools';

import type { ToolEntry } from '../../../helpers/execute/tool-entry.types.js';

/** Project structured Memory recall hits into source-selector records. */
export function mapMemoryReferences(result: ToolEntry): unknown[] {
  const recall = result.result as MemoryPartitionRecallToolResult;
  if (!Array.isArray(recall.hits)) return [];
  return recall.hits.map((hit) => ({
    id: hit.id,
    text: hit.text,
    path: hit.path,
    createdAt: hit.createdAt,
    score: hit.score,
  }));
}
