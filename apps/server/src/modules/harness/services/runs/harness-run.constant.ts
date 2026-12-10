/** Durable schema version for the server-compiled domain execution plan. */
export const HARNESS_DOMAIN_PLAN_VERSION = 1;

/** Completed/cancelled run scope shares the 24-hour domain-output lifetime. */
export const HARNESS_RUN_RETENTION_MS = 24 * 60 * 60 * 1000;

/** Stable cursor page size for startup/reconnect cancellation recovery. */
export const HARNESS_CANCELLATION_RECOVERY_BATCH_SIZE = 100;
