import type {
  CompiledDomainPlan,
  CompiledDomainUnit,
} from '../../helpers/planning/compile-domain-plan.helper.types.js';

import type { HarnessTerminalRunStatus } from './resolve-harness-run-status.helper.types.js';

/** Identity required to start or resume the durable root run. */
export interface StartHarnessDomainRunParams {
  /** Logical request identity and run primary key. */
  requestId: string;
  /** Technical BullMQ root-job identity. */
  rootJobId: string;
  /** One-based BullMQ processing attempt, captured before execution. */
  attempt: number;
}

/** Final routed plan persisted after all interpretation recovery passes. */
export interface PersistHarnessDomainPlanParams {
  /** Logical request identity and run primary key. */
  requestId: string;
  /** Technical root-job identity guarded against stale topology writes. */
  rootJobId: string;
  /** Processing attempt guarded against stale topology writes. */
  attempt: number;
  /** Server-owned units, normalized edges, and exact-version subscriptions. */
  plan: CompiledDomainPlan;
}

/** Outcome of a root/attempt-guarded terminal transition. */
export type HarnessDomainRunFinishResult =
  | 'finished'
  | 'already-terminal'
  | 'superseded'
  | 'not-found'
  | 'unowned'
  | 'unfinalized';

/** Terminal state written after the current parent-owned response path. */
export interface FinishHarnessDomainRunParams {
  /** Logical request identity and run primary key. */
  requestId: string;
  /** Technical root-job identity guarded against stale completion. */
  rootJobId: string;
  /** Processing attempt guarded against stale completion. */
  attempt: number;
  /** Terminal run state derived from the parent outcome. */
  status: HarnessTerminalRunStatus;
}

/** Current identity for the dedicated completed-to-failed streaming correction. */
export type CorrectHarnessStreamingFailureParams = Omit<
  FinishHarnessDomainRunParams,
  'status'
>;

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

/** Exact-version subscription lookup used by later output dispatch. */
export interface ListActiveHarnessSubscriptionsParams {
  /** Originating request identity. */
  requestId: string;
  /** Producer whose emitted output is being dispatched. */
  producerUnitId: string;
  /** Namespaced producer output type. */
  outputType: string;
  /** Exact compatible schema version. */
  schemaVersion: number;
}
