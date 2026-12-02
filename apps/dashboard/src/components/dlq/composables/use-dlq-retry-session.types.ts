import type { DlqEntry } from '@/types/dlq-entry.model';

/** Existing or recovered conversation prepared for one DLQ retry. */
export interface DlqRetrySession {
  /** Local store id of the existing or recovered target conversation. */
  conversationStoreId: string;
  /** Original failed harness request id reused by the retry. */
  requestId: string;
  /** Original socket event/channel to subscribe and track. */
  event: string;
  /** Original socket room; empty when the conversation is room-less. */
  roomId: string;
  /** Original stream mode used when preparing the retry turn. */
  stream: boolean;
}

/** Retry preparation and terminal-state workflows exposed to DLQ actions. */
export interface DlqRetrySessionController {
  /** Recover or load the conversation and prepare its failed turn for replay. */
  prepareRetrySession: (entry: DlqEntry) => Promise<DlqRetrySession>;
  /** Record successful requeue diagnostics for the retry request. */
  completeRetrySession: (session: DlqRetrySession) => void;
  /** Reset pending stream state and mark the retry turn as failed. */
  failRetrySession: (session: DlqRetrySession) => void;
}
