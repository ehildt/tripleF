import type {
  DomainDataDescriptor,
  DomainExecutionUnit,
} from '@triplef/agent/schemas';

import type {
  CompiledDomainUnit,
  DomainDependency,
  DomainSubscription,
} from './compile-domain-plan.helper.types.js';
import type { DomainCapability } from './domain-capability.model.js';

/** Inputs for constructing at most one compatible optional consumer. */
export interface CreateReactiveDomainConsumerParams {
  /** Root request identity included in deterministic IDs. */
  requestId: string;
  /** Explicit producer whose declared output may activate a consumer. */
  producer: DomainExecutionUnit;
  /** Candidate consumer capability. */
  consumer: DomainCapability;
  /** Producer output descriptor being considered. */
  descriptor: DomainDataDescriptor;
  /** Explicit units used to suppress duplicate activation. */
  explicitUnits: readonly DomainExecutionUnit[];
  /** All explicit and previously derived unit IDs used for collision detection. */
  existingUnitIds: readonly string[];
}

/** One optional consumer with its non-blocking dependency and typed subscription. */
export interface ReactiveDomainConsumer {
  /** Newly derived optional execution unit. */
  unit: CompiledDomainUnit;
  /** Non-blocking edge from the explicit producer. */
  dependency: DomainDependency;
  /** Exact-version route that activates the derived unit. */
  subscription: DomainSubscription;
}
