import type { Job } from 'bullmq';
import { ZodError } from 'zod';

import { HarnessRootJobIdSchema } from '../../jobs/job-identity.schema.js';
import { normalizeHarnessJobPayload } from '../../jobs/normalize-harness-job-payload.helper.js';

import type { FinishHarnessDomainRunParams } from './run-lifecycle.repository.types.js';

/** Build a guarded terminal transition after BullMQ exhausts a parent job. */
export function createExhaustedRunFailure(
  job: Job<unknown>,
): FinishHarnessDomainRunParams | null {
  try {
    const payload = normalizeHarnessJobPayload(job.data);
    if (payload.kind !== 'parent-request') return null;

    const reason = job.failedReason?.toLowerCase() ?? '';

    return {
      requestId: payload.requestId,
      rootJobId: HarnessRootJobIdSchema.parse(job.id),
      attempt: job.attemptsMade,
      status: reason.includes('cancel') ? 'cancelled' : 'failed',
    };
  } catch (error) {
    // Invalid jobs never started a durable run; retain generic DLQ behavior.
    if (error instanceof ZodError) return null;
    throw error;
  }
}
