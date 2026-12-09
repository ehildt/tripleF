import { DomainExecutionIdSchema } from '@triplef/agent/schemas';
import { z } from 'zod';

import {
  HarnessOutputRefSchema,
  HarnessRequestIdSchema,
  HarnessRootJobIdSchema,
} from '../../../jobs/job-identity.schema.js';

/** Compact BullMQ child return value used as a direct-to-parent lookup receipt. */
export const HarnessDomainUnitChildReceiptSchema = z.strictObject({
  /** Originating request identity. */
  requestId: HarnessRequestIdSchema,
  /** Parent root identity, copied explicitly rather than inferred from job name. */
  rootJobId: HarnessRootJobIdSchema,
  /** Completed request-local unit identity. */
  unitId: DomainExecutionIdSchema,
  /** Stable output event identity. */
  eventId: z.string().min(1).max(512),
  /** Durable public output reference; the payload itself is not returned. */
  outputRef: HarnessOutputRefSchema,
});

/** Compact serializable return value persisted by BullMQ for a completed child. */
export type HarnessDomainUnitChildReceipt = z.infer<
  typeof HarnessDomainUnitChildReceiptSchema
>;
