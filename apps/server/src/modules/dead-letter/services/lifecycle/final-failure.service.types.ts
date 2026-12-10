import type { Prisma } from '../../../../generated/prisma/client.js';

/** Compact technical identity required to persist one final failure. */
export interface FinalFailureSource {
  /** BullMQ queue that owns the technical job. */
  queueName: string;
  /** Current technical job or root-generation identifier. */
  jobId: string;
  /** BullMQ job name retained for operational display. */
  jobName: string;
  /** Number of attempts already consumed by this technical job. */
  attemptsMade: number;
  /** Original queue payload retained in the durable DLQ copy. */
  payload: unknown;
}

/** Prepared technical identity and persistence data for a final failure. */
export interface FinalFailureWrite {
  /** Unique queue/job/name identity supplied to the DLQ upsert. */
  input: Pick<FinalFailureSource, 'queueName' | 'jobId' | 'jobName'>;
  /** Failure, correlation, retry, payload, and claim-preservation fields. */
  data: Partial<Prisma.DeadLetterJobCreateInput>;
}

/** Durable parent identity for an application failure completed by BullMQ. */
export interface HarnessApplicationFailureParams {
  /** Logical Harness request whose run owns the failure transaction. */
  requestId: string;
  /** Current technical parent root generation. */
  rootJobId: string;
  /** Parent attempt being finalized by the owning run. */
  attempt: number;
  /** Strict parent envelope restored from the durable run checkpoint. */
  parentPayload: Prisma.InputJsonValue;
  /** Application-level failure committed with the terminal run state. */
  failedReason: string;
}
