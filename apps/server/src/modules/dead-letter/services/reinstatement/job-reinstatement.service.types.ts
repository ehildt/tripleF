/** Selection policy for one API-triggered DLQ reinstatement batch. */
export type ReinstateOptions = {
  /** Explicit durable DLQ row IDs; an empty or omitted list selects due work. */
  ids?: string[];
  /** Maximum number of due Harness parents selected when IDs are omitted. */
  batchSize?: number;
};

/** Durable rows successfully placed into their owning BullMQ queue. */
export interface ReinstateResult {
  /** Number of DLQ rows whose replacement was accepted or confirmed present. */
  restored: number;
  /** Durable DLQ row IDs in their sequential processing order. */
  ids: string[];
}
