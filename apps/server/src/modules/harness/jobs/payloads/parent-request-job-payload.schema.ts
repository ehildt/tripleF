import { z } from 'zod';

import type { HarnessJobPayload } from '../../dtos/harness-job.dto.js';
import { isSerializableJsonValue } from '../helpers/is-serializable-json-value.helper.js';
import { HarnessRequestIdSchema } from '../job-identity.schema.js';

/** Runtime validator for the original serializable parent request. */
export const HarnessParentRequestJobPayloadSchema = z.strictObject({
  kind: z.literal('parent-request'),
  requestId: HarnessRequestIdSchema,
  meta: z.custom<HarnessJobPayload['meta']>(isSerializableJsonValue),
  filters: z.custom<HarnessJobPayload['filters']>(isSerializableJsonValue),
}) satisfies z.ZodType<HarnessJobPayload>;
