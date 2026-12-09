/** Summary of one committed-outbox recovery drain. */
export interface HarnessOutboxRelaySummary {
  /** Number of unpublished records examined. */
  listed: number;
  /** Number for which this relay recorded queue acceptance. */
  published: number;
  /** Number permanently failed because their handoff expired before dispatch. */
  expired: number;
  /** Number permanently rejected because the stored envelope is invalid. */
  invalid: number;
  /** Number concurrently completed by another relay. */
  alreadyHandled: number;
}
