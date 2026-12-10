import { DomainExecutionIdSchema } from '@triplef/agent/schemas';
import { z } from 'zod';

import {
  HarnessRequestIdSchema,
  HarnessRootJobIdSchema,
} from '../job-identity.schema.js';

/** Identity-only command to execute one durable domain unit. */
export const DomainUnitJobPayloadSchema = z.strictObject({
  kind: z.literal('domain-unit'),
  requestId: HarnessRequestIdSchema,
  rootJobId: HarnessRootJobIdSchema,
  unitId: DomainExecutionIdSchema,
  /** Root processing attempt reserved by the dispatching claim. */
  attempt: z.int().min(1),
});

/** Serializable domain-unit command; task and policy load from durable state. */
export type DomainUnitJobPayload = z.infer<typeof DomainUnitJobPayloadSchema>;
