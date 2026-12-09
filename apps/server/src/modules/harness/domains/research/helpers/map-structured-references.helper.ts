import type { EncyclopediaReadToolResult } from '@triplef/agent/tools';

import type { ToolEntry } from '../../../helpers/execute/tool-entry.types.js';

import { mapKnowledgeSearchReferences } from './map-knowledge-search-references.helper.js';
import { mapMemoryReferences } from './map-memory-references.helper.js';

type StructuredReferenceMapper = (result: ToolEntry) => unknown[];

const STRUCTURED_REFERENCE_MAPPERS: Readonly<
  Record<string, StructuredReferenceMapper | undefined>
> = {
  'memory-partition-recall': mapMemoryReferences,
  'encyclopedia-search': mapKnowledgeSearchReferences,
};

/** Map structured tool envelopes while preserving other fetched payloads. */
export function mapStructuredReferences(result: ToolEntry): unknown[] {
  const mapper = STRUCTURED_REFERENCE_MAPPERS[result.toolName];
  if (mapper) return mapper(result);
  if (result.toolName === 'encyclopedia-read') {
    const read = result.result as EncyclopediaReadToolResult;
    return read.document ? [read.document] : [];
  }
  return [result.result];
}
