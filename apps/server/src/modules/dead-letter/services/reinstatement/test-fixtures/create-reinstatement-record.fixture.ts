import { HARNESS_QUEUE } from '../../../../queue/constants/queue.constants.js';
import type { ReinstatementRecord } from '../reinstatement.repository.types.js';

export function createReinstatementRecord(
  overrides: Partial<ReinstatementRecord> = {},
): ReinstatementRecord {
  return {
    id: 'dlq-1',
    queueName: HARNESS_QUEUE,
    jobId: 'old-job-1',
    requestId: 'req-1',
    rootJobId: 'old-job-1',
    jobName: 'interpret',
    payload: {
      kind: 'parent-request',
      requestId: 'req-1',
      meta: [],
      filters: {},
    },
    status: 'Failed',
    ...overrides,
  } as ReinstatementRecord;
}
