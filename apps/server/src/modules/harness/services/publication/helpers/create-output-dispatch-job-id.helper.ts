import { createHash } from 'node:crypto';

import type { CreateOutputDispatchJobIdParams } from './create-output-dispatch-job-id.helper.types.js';

/** Create a deterministic, non-numeric BullMQ ID without Redis separators. */
export function createOutputDispatchJobId(
  params: CreateOutputDispatchJobIdParams,
): string {
  const digest = createHash('sha256')
    .update(JSON.stringify([params.eventId, params.rootJobId]))
    .digest('hex');
  return `output-dispatch-${digest}`;
}
