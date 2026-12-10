/** Result of a guarded transition between retention stages. */
export interface MoveRetentionStatusResult {
  /** Number of rows still in the expected source stage and therefore moved. */
  moved: number;
}

/** Confirmed result of permanently deleting retained DLQ rows. */
export interface HardDeleteDeadLetterJobsResult {
  /** Number of rows deleted while still Removed. */
  count: number;
  /** Row-locked identities confirmed deleted by the transaction. */
  deletedIds: string[];
}
