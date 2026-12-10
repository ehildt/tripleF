/** Completed-hook marker for one queue and technical job generation. */
export interface ApplicationFailureState {
  /** Application-level failure to record when BullMQ completes the job. */
  failedReason: string;
  /** Whether the owning run transaction already persisted the DLQ record. */
  recorded: boolean;
}
