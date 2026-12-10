/** Technical/logical job fields used to derive harness lifecycle correlation. */
export interface HarnessDlqCorrelationInput {
  /** Raw normalized or legacy harness job payload. */
  payload: unknown;
  /** Actual BullMQ job ID, when available. */
  jobId?: string;
}

/** Stable logical/root identity stored independently of a technical child ID. */
export interface HarnessDlqCorrelation {
  /** Logical request shared by the complete execution tree. */
  requestId: string;
  /** Current root generation; child payloads carry it authoritatively. */
  rootJobId: string | null;
}
