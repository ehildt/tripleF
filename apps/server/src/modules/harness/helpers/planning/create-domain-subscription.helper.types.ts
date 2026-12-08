import type {
  DomainDataDescriptor,
  DomainExecutionUnit,
} from '@triplef/agent/schemas';

import type { DomainSubscription } from './compile-domain-plan.helper.types.js';

/** Inputs for constructing one deterministic exact-version subscription. */
export interface CreateDomainSubscriptionParams {
  /** Root request identity included in the stable activation identity. */
  requestId: string;
  /** Unit producing the output. */
  producerUnitId: DomainExecutionUnit['id'];
  /** Unit consuming the output. */
  consumerUnitId: DomainExecutionUnit['id'];
  /** Exact output descriptor shared by producer and consumer. */
  descriptor: DomainDataDescriptor;
  /** Whether the route came from an explicit dependency or reactive derivation. */
  activation: DomainSubscription['activation'];
}
