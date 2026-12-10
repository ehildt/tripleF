/** DLQ recording policy for one technically failed BullMQ job. */
export interface HandleFailedJobOptions {
  /** Set false when the parent root owns the sole user-facing failure record. */
  recordFailure?: boolean;
  /** BullMQ UnrecoverableError is final even when ordinary attempts remain. */
  permanent?: boolean;
}
