import type {
  HarnessDomainHandoff,
  HarnessDomainOutbox,
  Prisma,
} from '../../../../generated/prisma/client.js';

import type { HarnessDomainOutputEnvelope } from './output-envelope.schema.js';

/** Fully validated state committed by one domain-output publication. */
export interface CommitHarnessDomainOutputParams {
  /** Durable event with creation and expiration timestamps. */
  envelope: HarnessDomainOutputEnvelope;
  /** Descriptor-validated plain JSON handoff payload. */
  payload: Prisma.InputJsonValue;
  /** Current BullMQ parent root identity. */
  rootJobId: string;
  /** Optional session scope for session-free requests. */
  sessionId?: string;
  /** Optional conversation scope. */
  conversationId?: string;
}

/** Result of creating or matching an existing durable publication. */
export interface CommitHarnessDomainOutputResult {
  /** Whether this call created the handoff and outbox records. */
  created: boolean;
  /** Committed durable handoff. */
  handoff: HarnessDomainHandoff;
  /** Committed outbound event. */
  outbox: HarnessDomainOutbox;
}
