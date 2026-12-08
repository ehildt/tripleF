import type { CompiledDomainPlan } from './compile-domain-plan.helper.types.js';
import type { DomainCapability } from './domain-capability.model.js';

/** Inputs for deriving optional consumers from an already compiled explicit plan. */
export interface DeriveReactiveDomainConsumersParams {
  /** Root request identity included in deterministic consumer and subscription IDs. */
  requestId: string;
  /** Required classifier-requested plan that may produce declared outputs. */
  explicitPlan: CompiledDomainPlan;
  /** Enabled capabilities eligible for exact-version reactive activation. */
  capabilities: readonly DomainCapability[];
}
