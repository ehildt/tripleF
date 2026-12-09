/** Parameters for validating direct child receipts from BullMQ. */
export interface IndexDomainUnitChildReceiptsParams {
  /** Authoritative request identity. */
  readonly requestId: string;
  /** Authoritative parent root identity. */
  readonly rootJobId: string;
  /** Untrusted compact return values keyed by BullMQ internally. */
  readonly values: readonly unknown[];
}
