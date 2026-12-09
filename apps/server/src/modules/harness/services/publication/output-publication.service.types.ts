import type { DomainOutputEvent } from '@triplef/agent/schemas';

import type { DomainUnitExecutionRecord } from '../execution/domain-execution-record.model.js';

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

/** Input for atomically completing one producer and publishing its output. */
export interface PublishHarnessDomainUnitCompletionParams {
  /** Successful isolated worker result and its reference-only event. */
  record: DomainUnitExecutionRecord;
  /** Current BullMQ parent root identity. */
  rootJobId: string;
  /** Current one-based durable run attempt. */
  attempt: number;
  /** Current one-based BullMQ child execution attempt fenced with completion. */
  executionAttempt: number;
  /** Optional session scope for session-free requests. */
  sessionId?: string;
  /** Optional conversation scope. */
  conversationId?: string;
}
