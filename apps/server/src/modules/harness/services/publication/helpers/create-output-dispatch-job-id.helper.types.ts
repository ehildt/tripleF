/** Parameters for deriving one durable output dispatch job identity. */
export interface CreateOutputDispatchJobIdParams {
  /** Stable committed event identity shared by all delivery attempts. */
  eventId: string;
  /** Current root generation; edited fresh roots cannot reuse retained jobs. */
  rootJobId: string;
}
