import type { DomainExecutionPlan } from '@triplef/agent/schemas';

import type { DomainCapability } from './domain-capability.model.js';

/** Inputs for compiling only classifier-requested units and their typed edges. */
export interface CompileExplicitDomainPlanParams {
  /** Root request identity included in deterministic subscription IDs. */
  requestId: string;
  /** Already schema-parsed and graph-validated classifier proposals. */
  plan: DomainExecutionPlan;
  /** Enabled capabilities shared with prompting and graph validation. */
  capabilities: readonly DomainCapability[];
}
