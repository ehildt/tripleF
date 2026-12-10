import { HarnessQueueJobPayloadSchema } from '../../../jobs/harness-job-payload.schema.js';

import { createCanonicalJsonHash } from './create-canonical-json-hash.helper.js';

/** Bind a durable interpretation to the complete authoritative parent payload. */
export function createHarnessParentInputHash(value: unknown): string {
  const payload = HarnessQueueJobPayloadSchema.parse(value);

  if (payload.kind !== 'parent-request')
    throw new Error('Harness input hash requires a parent-request job');

  return createCanonicalJsonHash(payload);
}
