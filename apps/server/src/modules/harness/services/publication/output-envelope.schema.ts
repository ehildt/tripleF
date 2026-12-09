import { DomainOutputEventSchema } from '@triplef/agent/schemas';
import { z } from 'zod';

/** Durable output notification with explicit creation and expiration timestamps. */
export const HarnessDomainOutputEnvelopeSchema = DomainOutputEventSchema.extend(
  {
    /** Time the durable handoff/outbox transaction was created. */
    createdAt: z.iso.datetime({ offset: true }),
    /** Time after which consumers must not read the handoff. */
    expiresAt: z.iso.datetime({ offset: true }),
  },
).refine(
  (envelope) => Date.parse(envelope.expiresAt) > Date.parse(envelope.createdAt),
  {
    message: 'Harness domain output expiration must follow creation',
    path: ['expiresAt'],
  },
);

/** Serializable durable event retained by the outbox. */
export type HarnessDomainOutputEnvelope = z.infer<
  typeof HarnessDomainOutputEnvelopeSchema
>;
