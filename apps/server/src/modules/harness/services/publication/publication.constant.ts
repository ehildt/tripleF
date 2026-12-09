/** Maximum serialized UTF-8 bytes for one durable domain handoff. */
export const HARNESS_HANDOFF_MAX_BYTES = 256 * 1024;

/** Retention interval for committed domain handoffs. */
export const HARNESS_HANDOFF_TTL_MS = 24 * 60 * 60 * 1000;

/** Maximum committed outbox records examined by one relay pass. */
export const HARNESS_OUTBOX_RELAY_BATCH_SIZE = 100;

/** BullMQ job name for reference-only output dispatch commands. */
export const OUTPUT_DISPATCH_JOB_NAME = 'output-dispatch';
