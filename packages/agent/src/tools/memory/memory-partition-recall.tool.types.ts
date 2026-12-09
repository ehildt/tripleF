import type { MemoryPoint } from './memory-point.model.js';
import type { MemoryToolScope } from './memory-tool-scope.types.js';

/** Application dependencies and scope used by the memory recall tool. */
export interface MemoryPartitionRecallDeps {
  /** Request-local memory, session, and conversation scope. */
  scope: MemoryToolScope;
  /** Execute one scoped semantic memory search. */
  searchByText: (input: {
    /** User memory partition queried by the tool. */
    memoryPartition: string;
    /** Natural-language semantic query. */
    text: string;
    /** Optional topic tags restricting the search. */
    tags?: string[];
    /** Optional exact phrase restriction. */
    contains?: string;
    /** Maximum number of records to return. */
    limit?: number;
  }) => Promise<MemoryPoint[]>;
}

/** Structured raw recall result retained for typed domain result mapping. */
export interface MemoryPartitionRecallToolResult {
  /** Scoped records returned by the memory application in relevance order. */
  hits: MemoryPoint[];
}
