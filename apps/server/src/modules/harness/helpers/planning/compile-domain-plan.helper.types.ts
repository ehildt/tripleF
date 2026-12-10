import type {
  DomainDataType,
  DomainExecutionPlan,
  DomainExecutionUnit,
  DomainSchemaVersion,
} from '@triplef/agent/schemas';

import type { DomainCapability } from './domain-capability.model.js';

/** One server-selected execution unit with policy excluded from classifier output. */
export interface CompiledDomainUnit extends DomainExecutionUnit {
  /** Required units block final composition; reactive units never do. */
  required: boolean;
  /** Whether the parent, classifier, or a compatible output owns activation. */
  activation: 'parent' | 'classifier' | 'subscription';
}

/** Request-local control dependency between two selected units. */
export interface DomainDependency {
  /** Upstream unit whose completion is required by this edge. */
  producerUnitId: DomainExecutionUnit['id'];
  /** Downstream unit waiting for the producer. */
  consumerUnitId: DomainExecutionUnit['id'];
  /** Whether this edge participates in required final-response completion. */
  required: boolean;
}

/** Exact-version request-local output subscription and stable activation identity. */
export interface DomainSubscription {
  /** Deterministic ID used to suppress repeated activation for the same logical output. */
  id: string;
  /** Unit producing the subscribed output. */
  producerUnitId: DomainExecutionUnit['id'];
  /** Unit activated by the compatible output. */
  consumerUnitId: DomainExecutionUnit['id'];
  /** Exact namespaced output type accepted by the consumer. */
  outputType: DomainDataType;
  /** Exact schema version accepted by the consumer. */
  schemaVersion: DomainSchemaVersion;
  /** Whether this is explicit required work or derived reactive work. */
  activation: 'classifier' | 'subscription';
  /** Request-scoped activation state; durable atomic claims remain a Phase 2 concern. */
  active: boolean;
}

/** Complete inert request plan; no field schedules or executes domain work. */
export interface CompiledDomainPlan {
  /** Selected units in stable dependency order. */
  units: CompiledDomainUnit[];
  /** Explicit and reactive control dependencies. */
  dependencies: DomainDependency[];
  /** Typed output routes available to later execution phases. */
  subscriptions: DomainSubscription[];
}

/** Inputs for the top-level legacy/clarification-aware plan compiler. */
export interface CompileDomainPlanParams {
  /** Root request identity included in deterministic subscription IDs. */
  requestId: string;
  /** Already schema-parsed and graph-validated classifier proposals. */
  plan: DomainExecutionPlan;
  /** Enabled capabilities shared with prompting and graph validation. */
  capabilities: readonly DomainCapability[];
  /** Clarification suppresses every proposed unit and subscription. */
  clarification: boolean;
}
