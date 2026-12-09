/** Summary of one bounded committed-outbox relay pass. */
export interface HarnessOutboxRelaySummary {
  /** Number of unpublished records examined. */
  listed: number;
  /** Number for which this relay recorded queue acceptance. */
  published: number;
  /** Number permanently failed because their handoff expired before dispatch. */
  expired: number;
  /** Number concurrently completed by another relay. */
  alreadyHandled: number;
}
