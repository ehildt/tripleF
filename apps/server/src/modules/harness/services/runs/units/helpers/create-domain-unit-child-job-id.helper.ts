import { createHash } from 'node:crypto';

import type { CreateDomainUnitChildJobIdParams } from './create-domain-unit-child-job-id.helper.types.js';

/** Create a deterministic, non-numeric BullMQ ID without Redis key separators. */
export function createDomainUnitChildJobId(
  params: CreateDomainUnitChildJobIdParams,
): string {
  const digest = createHash('sha256')
    .update(
      JSON.stringify([
        params.requestId,
        params.rootJobId,
        params.unitId,
        params.activation,
      ]),
    )
    .digest('hex');

  return `domain-unit-${digest}`;
}
