import type { DeadLetterJob } from '../../../generated/prisma/client.js';

/** Filters and pagination for the DLQ administration listing. */
export interface FindAllOptions {
  /** Exact lifecycle status to select. */
  status?: string;
  /** Case-insensitive queue-name fragment. */
  queueName?: string;
  /** Include records scheduled no later than this instant. */
  nextRetryAtBefore?: Date;
  /** Include records scheduled no earlier than this instant. */
  nextRetryAtAfter?: Date;
  /** Maximum number of rows returned. */
  limit?: number;
  /** Number of matching rows skipped. */
  offset?: number;
  /** Case-insensitive technical job-name fragment. */
  jobName?: string;
  /** Text matched against job identity, failure reason, and payload. */
  search?: string;
}

/** One bounded page of DLQ administration results. */
export interface FindAllResult {
  /** Rows in the requested page. */
  data: DeadLetterJob[];
  /** Total rows matching the filters before pagination. */
  total: number;
  /** Applied page size. */
  limit: number;
  /** Applied row offset. */
  offset: number;
}
