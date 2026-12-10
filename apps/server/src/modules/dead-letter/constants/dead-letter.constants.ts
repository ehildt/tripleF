export const DLQ_STATUSES = ['Failed', 'Active', 'Cleared', 'Removed'] as const;

/** Crash recovery lease for a claimed deterministic replacement job ID. */
export const REINSTATEMENT_CLAIM_LEASE_MS = 5 * 60 * 1000;
