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

export type FindAllOptions = {
  status?: string;
  queueName?: string;
  nextRetryAtBefore?: Date;
  nextRetryAtAfter?: Date;
  limit?: number;
  offset?: number;
  jobName?: string;
  search?: string;
};
