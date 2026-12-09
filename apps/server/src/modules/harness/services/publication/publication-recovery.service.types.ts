/** Operational signal that requested durable outbox reconciliation. */
export type HarnessPublicationRecoverySource =
  'startup' | 'reconnect' | 'commit';
