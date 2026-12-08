import type { DomainDataDescriptor } from '@triplef/agent/schemas';

import type { DomainCapability } from './domain-capability.model.js';

/** Find exact data-type/schema-version matches between a producer and consumer. */
export function findCompatibleDomainDescriptors(
  producer: DomainCapability,
  consumer: DomainCapability,
): DomainDataDescriptor[] {
  return producer.produces.filter((output) =>
    (consumer.consumes ?? []).some(
      (input) =>
        input.dataType === output.dataType &&
        input.schemaVersion === output.schemaVersion,
    ),
  );
}
