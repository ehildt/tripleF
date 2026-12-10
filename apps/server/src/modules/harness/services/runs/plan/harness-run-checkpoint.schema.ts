import { IntentSchema } from '@triplef/agent/schemas';
import { z } from 'zod';

/** Serializable interpretation state required to resume an immutable plan. */
export const HarnessInterpretationCheckpointSchema = z.strictObject({
  /** SHA-256 of the authoritative parent payload used for interpretation. */
  inputHash: z.string().regex(/^[a-f0-9]{64}$/),
  /** Final validated intent after clarification recovery and policy routing. */
  intent: IntentSchema,
  /** Optional interpretation input-token usage. */
  inputTokens: z.int().min(0).optional(),
  /** Optional interpretation output-token usage. */
  outputTokens: z.int().min(0).optional(),
});

/** Durable interpretation checkpoint stored with the domain plan. */
export type HarnessInterpretationCheckpoint = z.infer<
  typeof HarnessInterpretationCheckpointSchema
>;
