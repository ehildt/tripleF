/** Provider failure translated into a model-readable EODHD tool result. */
export interface EodhdErrorResult {
  /** Original provider error message. */
  error: string;
  /** Whether the caller should treat this as provider rate limiting. */
  rateLimited: boolean;
}
