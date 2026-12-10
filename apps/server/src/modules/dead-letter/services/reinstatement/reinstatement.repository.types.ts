import type { DeadLetterJob } from '../../../../generated/prisma/client.js';

/** Complete durable DLQ row consumed by reinstatement and recovery contexts. */
export type ReinstatementRecord = DeadLetterJob;

/** Bounded durable selection for parent-owned DLQ reinstatement. */
export interface FindReinstatableOptions {
  /** Maximum number of eligible records returned after policy exclusion. */
  limit: number;
  /** Only records due at or before this instant. */
  nextRetryAtBefore: Date;
  /** Queue whose internal command kinds are excluded before limiting. */
  queueName: string;
  /** Internal payload discriminants that cannot be independently reinstated. */
  excludedKinds: readonly string[];
}

/** Existing technical identity and rollback state for a reinstatement claim. */
export type ReinstatementClaimRecord = Pick<
  DeadLetterJob,
  'id' | 'jobId' | 'status' | 'requestId' | 'rootJobId' | 'reinstateClaimToken'
>;

/** Fresh parent correlation stored before BullMQ can execute the replacement. */
export interface ReinstatementCorrelation {
  /** Durable harness request scope locked before the replacement is claimed. */
  requestId: string;
  /** Root-generation identity assigned to the deterministic replacement. */
  rootJobId: string;
}
