/** Persisted interpretation fields that override environment defaults. */
export interface InterpretOverridesPatch {
  /** Total model attempts, including the initial classification call. */
  maxAttempts?: number;
}
