import { z } from 'zod';

import { DomainDataTypeSchema, DomainSchemaVersionSchema } from './domain-data-descriptor.model.js';
import { DomainExecutionIdSchema, DomainNameSchema } from './domain-execution.schema.js';

const DomainEventReferenceSchema = z.string().trim().min(1).max(512);

/**
 * Serializable notification that one domain produced a validated output.
 * Payloads, tool results, buffers, and cancellation state stay outside the event.
 */
export const DomainOutputEventSchema = z.strictObject({
  /** Stable unique event identity used for idempotent publication. */
  eventId: DomainEventReferenceSchema,
  /** Root harness request that correlates every domain unit. */
  requestId: DomainEventReferenceSchema,
  /** Request-local execution unit that produced the output. */
  unitId: DomainExecutionIdSchema,
  /** Stable public domain identifier of the producer. */
  domain: DomainNameSchema,
  /** Stable output data type used for subscription matching. */
  outputType: DomainDataTypeSchema,
  /** Exact output schema version accepted by consumers. */
  schemaVersion: DomainSchemaVersionSchema,
  /** Logical reference used to retrieve the validated output. */
  outputRef: DomainEventReferenceSchema,
  /** ISO-8601 production timestamp. */
  occurredAt: z.iso.datetime({ offset: true }),
});

/** Validated domain-output notification containing references rather than payload data. */
export type DomainOutputEvent = z.infer<typeof DomainOutputEventSchema>;
