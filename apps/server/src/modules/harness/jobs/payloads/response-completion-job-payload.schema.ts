import { z } from 'zod';

import {
  HarnessRequestIdSchema,
  HarnessRootJobIdSchema,
} from '../job-identity.schema.js';

/** Identity-only command to resume the parent-owned terminal response path. */
export const ResponseCompletionJobPayloadSchema = z.strictObject({
  kind: z.literal('response-completion'),
  requestId: HarnessRequestIdSchema,
  rootJobId: HarnessRootJobIdSchema,
});

/** Serializable response-completion command correlated with its root request. */
export type ResponseCompletionJobPayload = z.infer<
  typeof ResponseCompletionJobPayloadSchema
>;
