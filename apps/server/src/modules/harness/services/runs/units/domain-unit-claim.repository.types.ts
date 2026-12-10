import type { CompiledDomainUnit } from '../../../helpers/planning/compile-domain-plan.helper.types.js';

/** Logical unit identity used by an atomic pending-to-queued claim. */
export interface ClaimHarnessDomainUnitParams {
  /** Originating request identity. */
  requestId: string;
  /** Current root-job identity required for the atomic claim. */
  rootJobId: string;
  /** Current processing attempt required for the atomic claim. */
  attempt: number;
  /** Request-local unit identity. */
  unitId: string;
  /** Activation source included in the deterministic child-job identity. */
  activation: CompiledDomainUnit['activation'];
  /** Required work needs a running root; reactive work may follow parent completion. */
  required: boolean;
}

/** Successful atomic claim returned before any queue side effect. */
export interface HarnessDomainUnitClaim {
  /** Originating request identity. */
  requestId: string;
  /** Claimed request-local unit identity. */
  unitId: string;
  /** Deterministic BullMQ-safe child-job identity reserved by the claim. */
  childJobId: string;
}

/** Queue-confirmation outcome after the insertion-side race window. */
export type MarkDomainUnitDispatchedResult = 'confirmed' | 'rejected';

/** Current identity used to confirm actual BullMQ acceptance of a claimed unit. */
export interface MarkDomainUnitDispatchedParams {
  /** Originating request identity. */
  requestId: string;
  /** Current root generation. */
  rootJobId: string;
  /** Current processing attempt. */
  attempt: number;
  /** Request-local unit identity. */
  unitId: string;
  /** Previously reserved deterministic child-job identity. */
  childJobId: string;
}
