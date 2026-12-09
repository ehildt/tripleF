import { DomainOutputEventSchema } from '@triplef/agent/schemas';

import type {
  CreatedDomainOutputEvent,
  CreateDomainOutputEventParams,
} from './create-domain-output-event.helper.types.js';

/** Create a deterministic, serializable event containing references rather than payloads. */
export function createDomainOutputEvent(
  params: CreateDomainOutputEventParams,
): CreatedDomainOutputEvent {
  const descriptor = params.definition.produces[0];

  if (!descriptor || params.definition.produces.length !== 1)
    throw new Error(
      `Domain ${params.definition.domain} must declare exactly one output descriptor`,
    );

  return DomainOutputEventSchema.parse({
    eventId: `${params.requestId}:${params.unit.id}:${descriptor.dataType}:v${descriptor.schemaVersion}`,
    requestId: params.requestId,
    unitId: params.unit.id,
    domain: params.unit.domain,
    outputType: descriptor.dataType,
    schemaVersion: descriptor.schemaVersion,
    outputRef: params.result.outputRef,
    occurredAt: params.occurredAt,
  });
}
