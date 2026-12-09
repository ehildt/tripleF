import { z } from 'zod';

import type { HarnessJobPayload } from '../dtos/harness-job.dto.js';

import {
  type DomainUnitJobPayload,
  DomainUnitJobPayloadSchema,
} from './payloads/domain-unit-job-payload.schema.js';
import {
  type OutputDispatchJobPayload,
  OutputDispatchJobPayloadSchema,
} from './payloads/output-dispatch-job-payload.schema.js';
import { HarnessParentRequestJobPayloadSchema } from './payloads/parent-request-job-payload.schema.js';
import {
  type ResponseCompletionJobPayload,
  ResponseCompletionJobPayloadSchema,
} from './payloads/response-completion-job-payload.schema.js';

/** Strict discriminated union accepted by the harness queue processor. */
export const HarnessQueueJobPayloadSchema = z.discriminatedUnion('kind', [
  HarnessParentRequestJobPayloadSchema,
  DomainUnitJobPayloadSchema,
  OutputDispatchJobPayloadSchema,
  ResponseCompletionJobPayloadSchema,
]) satisfies z.ZodType<HarnessQueueJobPayload>;

/** Serializable payload for any harness-owned BullMQ job. */
export type HarnessQueueJobPayload =
  | HarnessJobPayload
  | DomainUnitJobPayload
  | OutputDispatchJobPayload
  | ResponseCompletionJobPayload;
