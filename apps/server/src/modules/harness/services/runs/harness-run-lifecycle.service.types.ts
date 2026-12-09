/** Persists an exhausted domain child's failure during coordinated failed-job handling. */
export type HarnessChildFailureHandler = () => Promise<void>;
