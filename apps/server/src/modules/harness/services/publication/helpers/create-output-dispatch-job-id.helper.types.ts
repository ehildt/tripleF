/** Parameters for deriving one durable output dispatch job identity. */
export interface CreateOutputDispatchJobIdParams {
  /** Stable committed event identity shared by all delivery attempts. */
  eventId: string;
}
