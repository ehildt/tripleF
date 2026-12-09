import type { DomainOutputEvent } from '@triplef/agent/schemas';

/** Input for durably committing one produced domain result and outbound event. */
export interface PublishHarnessDomainOutputParams {
  /** Existing reference-only event produced by the domain execution boundary. */
  event: DomainOutputEvent;
  /** Unvalidated output supplied by the producer. */
  output: unknown;
  /** Current BullMQ parent root identity. */
  rootJobId: string;
  /** Optional session scope for session-free requests. */
  sessionId?: string;
  /** Optional conversation scope. */
  conversationId?: string;
}
