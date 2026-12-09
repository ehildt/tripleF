import {
  DomainDataTypeSchema,
  DomainExecutionIdSchema,
  DomainSchemaVersionSchema,
} from '@triplef/agent/schemas';
import { z } from 'zod';

import {
  HarnessDomainEventIdSchema,
  HarnessOutputRefSchema,
  HarnessRequestIdSchema,
  HarnessRootJobIdSchema,
} from '../job-identity.schema.js';

/** Reference-only command that routes one committed domain output. */
export const OutputDispatchJobPayloadSchema = z.strictObject({
  kind: z.literal('output-dispatch'),
  requestId: HarnessRequestIdSchema,
  rootJobId: HarnessRootJobIdSchema,
  eventId: HarnessDomainEventIdSchema,
  producerUnitId: DomainExecutionIdSchema,
  outputType: DomainDataTypeSchema,
  schemaVersion: DomainSchemaVersionSchema,
  outputRef: HarnessOutputRefSchema,
});

/** Serializable output-dispatch command; no handoff payload or runtime context. */
export type OutputDispatchJobPayload = z.infer<
  typeof OutputDispatchJobPayloadSchema
>;
