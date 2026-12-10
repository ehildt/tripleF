import type { DeadLetterJob } from '../../../../generated/prisma/client.js';

/** Technical queue identity used to correlate repeated failures of one job. */
export interface DeadLetterFailureIdentity {
  /** BullMQ queue containing the failed job. */
  queueName: string;
  /** Technical BullMQ job identifier. */
  jobId: string;
  /** Stable BullMQ job name stored for administration and correlation. */
  jobName: string;
}

/** Observed job and lease generation eligible for completion clearing. */
export type CompletedFailureEntry = Pick<
  DeadLetterJob,
  | 'id'
  | 'queueName'
  | 'jobId'
  | 'status'
  | 'reinstateClaimedAt'
  | 'reinstateClaimToken'
>;

/** Durable counters and identity needed to settle a claimed final failure. */
export type ClaimedFailureRecord = Pick<
  DeadLetterJob,
  | 'id'
  | 'jobId'
  | 'status'
  | 'reinstateClaimToken'
  | 'failureHistory'
  | 'totalAttempts'
  | 'attemptsMade'
>;

/** Observed identity and lease generation for an already recorded failure. */
export type RecordedFailureEntry = Pick<
  DeadLetterJob,
  'id' | 'queueName' | 'jobId' | 'reinstateClaimedAt' | 'reinstateClaimToken'
>;
