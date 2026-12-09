import type { CompiledDomainUnit } from '../../helpers/planning/compile-domain-plan.helper.types.js';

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
