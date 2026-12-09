import {
  type HarnessQueueJobPayload,
  HarnessQueueJobPayloadSchema,
} from './harness-job-payload.schema.js';

/**
 * Normalize pre-envelope parent jobs using their existing filters.requestId.
 * New jobs always carry kind and top-level requestId; job.name is never read.
 */
export function normalizeHarnessJobPayload(
  value: unknown,
): HarnessQueueJobPayload {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return HarnessQueueJobPayloadSchema.parse(value);

  const record = value as Record<string, unknown>;
  if ('kind' in record) return HarnessQueueJobPayloadSchema.parse(record);

  const filters = record.filters;

  const legacyRequestId =
    typeof filters === 'object' && filters !== null && !Array.isArray(filters)
      ? (filters as Record<string, unknown>).requestId
      : undefined;

  return HarnessQueueJobPayloadSchema.parse({
    ...record,
    kind: 'parent-request',
    requestId: legacyRequestId,
  });
}
