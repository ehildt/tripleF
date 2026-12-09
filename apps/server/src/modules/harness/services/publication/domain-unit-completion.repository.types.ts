import type { HarnessDomainUnitExecutionSnapshot } from '../execution/durable/domain-unit-execution-snapshot.schema.js';

/** Request-local identity of one producer completion target. */
export interface FindDomainUnitCompletionParams {
  /** Originating request identity. */
  requestId: string;
  /** Producing execution unit. */
  unitId: string;
}

/** Root and attempt fencing for one producer completion. */
export interface DomainUnitRunFenceParams {
  /** Originating request identity. */
  requestId: string;
  /** Producing execution unit used in diagnostics. */
  unitId: string;
  /** Current BullMQ parent root identity. */
  rootJobId: string;
  /** Current one-based durable run attempt. */
  attempt: number;
}

/** Complete durable state required for a producer done transition. */
export interface CompleteDomainUnitParams extends DomainUnitRunFenceParams {
  /** Producer domain enforced by the completion write. */
  domain: string;
  /** Reference-only durable output identity. */
  outputRef: string;
  /** Validated internal execution projection without binary buffers. */
  snapshot: HarnessDomainUnitExecutionSnapshot;
}
