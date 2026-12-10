/** Current queue identity used to begin one durable domain child. */
export interface BeginDomainUnitExecutionParams {
  /** Originating request identity. */
  requestId: string;
  /** Current root generation. */
  rootJobId: string;
  /** Root processing attempt carried by the claimed child command. */
  attempt: number;
  /** Request-local unit identity. */
  unitId: string;
  /** Actual BullMQ child ID acquired by the worker. */
  childJobId: string;
  /** One-based BullMQ active-delivery counter; stalls and retries increase it. */
  executionAttempt: number;
}

/** Terminal child failure retained without overwriting completed output. */
export interface FailDomainUnitExecutionParams extends BeginDomainUnitExecutionParams {
  /** Bounded server-side diagnostic from the exhausted BullMQ job. */
  error: string;
}
