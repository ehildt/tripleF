import type {
  CompiledDomainUnit,
  DomainSubscription,
} from '../../helpers/planning/compile-domain-plan.helper.types.js';
import type { DomainUnitExecutionRecord } from '../../services/execution/domain-execution-record.model.js';

import type { DomainDefinition } from './domain-definition.model.js';
import type {
  DomainResolvedInput,
  DomainUnitTaskInput,
} from './domain-unit-context.model.js';

/** Inputs required to resolve task data and explicit producer handoffs. */
export interface ResolveDomainUnitInputsParams {
  /** Consumer execution unit. */
  readonly unit: CompiledDomainUnit;
  /** Consumer definition supplying accepted exact-version descriptors. */
  readonly definition: DomainDefinition;
  /** Successful producer records already collected in compiled plan order. */
  readonly records: ReadonlyMap<string, DomainUnitExecutionRecord>;
  /** Exact-version data routes; dependsOn alone remains ordering-only. */
  readonly subscriptions: readonly DomainSubscription[];
}

/** Validated direct task input and dependency outputs for one consumer. */
export interface ResolvedDomainUnitInputs {
  /** Parsed direct task input, omitted when the unit supplied none. */
  readonly input?: DomainUnitTaskInput;
  /** Parsed dependency outputs in the unit's declared dependsOn order. */
  readonly inputs: DomainResolvedInput[];
}
