import { hashPayload } from '@triplef/helpers/hash-payload';

import { createDomainSubscription } from './create-domain-subscription.helper.js';
import type {
  CreateReactiveDomainConsumerParams,
  ReactiveDomainConsumer,
} from './create-reactive-domain-consumer.helper.types.js';

/** Maximum explicit plus derived units accepted for one request. */
const MAX_COMPILED_UNITS = 8;

/** Create one eligible optional consumer, or return undefined when policy excludes it. */
export function createReactiveDomainConsumer(
  params: CreateReactiveDomainConsumerParams,
): ReactiveDomainConsumer | undefined {
  const { producer, consumer, descriptor } = params;
  if (consumer.domain === producer.domain) return undefined;
  if (consumer.activation === 'classifier') return undefined;

  if (
    !(consumer.consumes ?? []).some(
      (input) =>
        input.dataType === descriptor.dataType &&
        input.schemaVersion === descriptor.schemaVersion,
    )
  )
    return undefined;

  if (
    params.explicitUnits.some(
      (unit) =>
        unit.domain === consumer.domain && unit.dependsOn.includes(producer.id),
    )
  )
    return undefined;

  if (params.existingUnitIds.length >= MAX_COMPILED_UNITS) return undefined;
  if (!consumer.reactiveTask)
    throw new Error(
      `Subscription-capable domain has no reactive task: ${consumer.domain}`,
    );

  const identity = `${producer.id}:${consumer.domain}:${descriptor.dataType}:${descriptor.schemaVersion}`;
  const digest = hashPayload(identity, 'sha256').slice(0, 16);
  const prefix = `${producer.id}.${consumer.domain}`.slice(0, 47);
  const consumerUnitId = `${prefix}.${digest}`;

  if (params.existingUnitIds.includes(consumerUnitId))
    throw new Error(`Domain execution unit ID collision: ${consumerUnitId}`);

  return {
    unit: {
      id: consumerUnitId,
      domain: consumer.domain,
      task: consumer.reactiveTask,
      dependsOn: [producer.id],
      ...(consumer.reactiveInput
        ? { input: structuredClone(consumer.reactiveInput) }
        : {}),
      required: false,
      activation: 'subscription',
    },
    dependency: {
      producerUnitId: producer.id,
      consumerUnitId,
      required: false,
    },
    subscription: createDomainSubscription({
      requestId: params.requestId,
      producerUnitId: producer.id,
      consumerUnitId,
      descriptor,
      activation: 'subscription',
    }),
  };
}
