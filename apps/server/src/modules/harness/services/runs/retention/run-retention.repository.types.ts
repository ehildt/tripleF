/** One DLQ row selected for permanent erasure and its logical harness scope. */
export interface HarnessRunRetentionRecord {
  /** Durable DLQ row identity. */
  id: string;
  /** Correlated logical request identity. */
  requestId: string;
}

/** DLQ deletion count and request scopes whose attachments may be erased. */
export interface HarnessRunRetentionResult {
  /** Number of selected DLQ rows permanently deleted. */
  deleted: number;
  /** Rows actually deleted while still Removed. */
  deletedIds: string[];
  /** Scopes with no remaining DLQ record or active durable run. */
  releasedRequestIds: string[];
}
