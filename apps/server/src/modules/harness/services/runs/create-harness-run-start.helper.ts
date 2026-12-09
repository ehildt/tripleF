import type { Job } from 'bullmq';

import { HarnessRootJobIdSchema } from '../../jobs/job-identity.schema.js';
import { normalizeHarnessJobPayload } from '../../jobs/normalize-harness-job-payload.helper.js';

import type { StartHarnessDomainRunParams } from './harness-run.repository.types.js';

/** Resolve and validate one parent root identity before context construction. */
export function createHarnessRunStart(
  job: Job<unknown>,
): StartHarnessDomainRunParams {
  const payload = normalizeHarnessJobPayload(job.data);
  if (payload.kind !== 'parent-request')
    throw new Error('Harness context requires a parent-request job');

  return {
    requestId: payload.requestId,
    rootJobId: HarnessRootJobIdSchema.parse(job.id),
    attempt: job.attemptsMade + 1,
  };
}
