import { HarnessQueueJobPayloadSchema } from '../../harness/jobs/harness-job-payload.schema.js';

import type {
  HarnessDlqCorrelation,
  HarnessDlqCorrelationInput,
} from './get-harness-dlq-correlation.helper.types.js';

/** Derive correlation only from validated queue envelopes. */
export function getHarnessDlqCorrelation(
  input: HarnessDlqCorrelationInput,
): HarnessDlqCorrelation | null {
  try {
    const payload = HarnessQueueJobPayloadSchema.parse(input.payload);
    return {
      requestId: payload.requestId,
      rootJobId:
        payload.kind === 'parent-request'
          ? (input.jobId ?? null)
          : payload.rootJobId,
    };
  } catch {
    return null;
  }
}
