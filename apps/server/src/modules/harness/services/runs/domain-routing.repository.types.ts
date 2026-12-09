/** Exact-version subscription lookup used by later output dispatch. */
export interface ListActiveHarnessSubscriptionsParams {
  /** Originating request identity. */
  requestId: string;
  /** Producer whose emitted output is being dispatched. */
  producerUnitId: string;
  /** Namespaced producer output type. */
  outputType: string;
  /** Exact compatible schema version. */
  schemaVersion: number;
}
