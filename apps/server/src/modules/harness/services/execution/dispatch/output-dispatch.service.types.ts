/** Compact serializable result of routing one durable domain output. */
export interface OutputDispatchResult {
  /** Originating request identity. */
  requestId: string;
  /** Stable output event identity. */
  eventId: string;
  /** Logical handoff reference, never its payload. */
  outputRef: string;
  /** Active compatible subscriptions joined by this delivery. */
  matched: number;
  /** Consumer jobs for which this delivery confirmed queue acceptance. */
  dispatched: number;
}
