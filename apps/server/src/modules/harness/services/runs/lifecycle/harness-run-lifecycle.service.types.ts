/** Persists an exhausted domain child's failure during coordinated failed-job handling. */
export type HarnessChildFailureHandler = () => Promise<void>;

/** BullMQ failure metadata not retained on the serialized Job object. */
export interface HarnessFailedJobOptions {
  /** Whether the worker emitted an actual UnrecoverableError instance. */
  permanent: boolean;
}
