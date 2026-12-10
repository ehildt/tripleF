import { z } from 'zod';

/** Compact cross-worker command for one technical BullMQ job identity. */
export const HarnessCancellationMessageSchema = z.strictObject({
  jobId: z.string().min(1),
  reason: z.string().min(1).max(2000),
});

/** Serializable Relay message; no queue payload or execution policy is embedded. */
export type HarnessCancellationMessage = z.infer<
  typeof HarnessCancellationMessageSchema
>;
