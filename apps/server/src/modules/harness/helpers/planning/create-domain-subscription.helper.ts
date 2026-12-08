import { hashPayload } from '@triplef/helpers/hash-payload';

import type { DomainSubscription } from './compile-domain-plan.helper.types.js';
import type { CreateDomainSubscriptionParams } from './create-domain-subscription.helper.types.js';

/** Create one deterministic request-local subscription identity and typed route. */
export function createDomainSubscription(
  params: CreateDomainSubscriptionParams,
): DomainSubscription {
  const identity = [
    params.requestId,
    params.producerUnitId,
    params.consumerUnitId,
    params.descriptor.dataType,
    params.descriptor.schemaVersion,
  ].join(':');
  return {
    id: `subscription.${hashPayload(identity, 'sha256').slice(0, 32)}`,
    producerUnitId: params.producerUnitId,
    consumerUnitId: params.consumerUnitId,
    outputType: params.descriptor.dataType,
    schemaVersion: params.descriptor.schemaVersion,
    activation: params.activation,
    active: true,
  };
}
