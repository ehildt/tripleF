import type { CompiledDomainUnit } from '../../../helpers/planning/compile-domain-plan.helper.types.js';

/** Current request identity for one possible consumer dispatch. */
export interface EnsureDomainUnitDispatchParams {
  /** Originating request identity. */
  requestId: string;
  /** Current root generation. */
  rootJobId: string;
  /** Candidate request-local unit. */
  unitId: string;
  /** Activation source that must match the persisted unit. */
  activation: CompiledDomainUnit['activation'];
}

/** Result of checking dependency eligibility and durable queue acceptance. */
export interface DomainUnitDispatchResult {
  /** Whether work was queued, remains blocked, is active, or is settled. */
  status: 'dispatched' | 'deferred' | 'running' | 'done' | 'skipped';
  /** Deterministic child ID when one is durably associated with the unit. */
  childJobId?: string;
}
