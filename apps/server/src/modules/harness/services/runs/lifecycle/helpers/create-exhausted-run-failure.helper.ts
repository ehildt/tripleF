import type { Job } from 'bullmq';
import { ZodError } from 'zod';

import { HarnessQueueJobPayloadSchema } from '../../../../jobs/harness-job-payload.schema.js';
import { isHarnessCancellation } from '../../../../jobs/helpers/is-harness-cancellation.helper.js';
import { HarnessRootJobIdSchema } from '../../../../jobs/job-identity.schema.js';
import type { FinishHarnessDomainRunParams } from '../run-lifecycle.repository.types.js';

/** Build a guarded terminal transition after BullMQ exhausts a parent job. */
export function createExhaustedRunFailure(
  job: Job<unknown>,
): FinishHarnessDomainRunParams | null {
  try {
    const payload = HarnessQueueJobPayloadSchema.parse(job.data);
    if (payload.kind !== 'parent-request') return null;

    return {
      requestId: payload.requestId,
      rootJobId: HarnessRootJobIdSchema.parse(job.id),
      attempt: job.attemptsMade,
      status: isHarnessCancellation(job.failedReason) ? 'cancelled' : 'failed',
    };
  } catch (error) {
    // Invalid jobs never started a durable run; retain generic DLQ behavior.
    if (error instanceof ZodError) return null;
    throw error;
  }
}
