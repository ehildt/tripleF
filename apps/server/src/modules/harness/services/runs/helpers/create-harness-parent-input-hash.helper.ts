import { normalizeHarnessJobPayload } from '../../../jobs/normalize-harness-job-payload.helper.js';

import { createCanonicalJsonHash } from './create-canonical-json-hash.helper.js';

/** Bind a durable interpretation to the complete authoritative parent payload. */
export function createHarnessParentInputHash(payload: unknown): string {
  const normalized = normalizeHarnessJobPayload(payload);

  if (normalized.kind !== 'parent-request')
    throw new Error('Harness input hash requires a parent-request job');

  return createCanonicalJsonHash(normalized);
}
