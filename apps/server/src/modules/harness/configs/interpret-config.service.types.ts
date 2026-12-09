/** Environment-backed interpretation limits. */
export interface InterpretConfig {
  /** Total model attempts, including the initial classification call. */
  maxAttempts: number;
}
