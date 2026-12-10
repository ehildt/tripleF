import type { CompiledDomainPlan } from '../../../helpers/planning/compile-domain-plan.helper.types.js';

import type { HarnessInterpretationCheckpoint } from './harness-run-checkpoint.schema.js';

/** Unchanged-input fresh-root state that must be rebound without changing the plan. */
export interface ResetUnfinishedDomainPlanParams {
  /** Logical request identity and run primary key. */
  requestId: string;
  /** Fresh BullMQ root generation used for subsequent queue identities. */
  rootJobId: string;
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
  /** Final interpretation required to resume without another classifier call. */
  interpretation: HarnessInterpretationCheckpoint;
}
