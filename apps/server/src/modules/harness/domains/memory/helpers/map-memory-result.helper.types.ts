/** Structured fields shared by Memory mutation tool envelopes. */
export interface MemoryMutationEnvelope {
  /** Number of affected records when the operation completed. */
  deleted?: number;
  /** Tool-translated provider failure. */
  error?: string;
}
