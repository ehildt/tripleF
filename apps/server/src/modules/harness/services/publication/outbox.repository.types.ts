import type { HarnessDomainOutbox } from '../../../../generated/prisma/client.js';

import type { HarnessDomainOutputEnvelope } from './output-envelope.schema.js';

/** Durable state required to create or match one outbound event. */
export interface CommitOutboxParams {
  /** Durable event with creation and expiration timestamps. */
  envelope: HarnessDomainOutputEnvelope;
  /** Current BullMQ parent root identity. */
  rootJobId: string;
}

/** Result of creating or matching an outbound event. */
export interface CommitOutboxResult {
  /** Whether this operation inserted the outbound event. */
  created: boolean;
  /** Committed outbound event. */
  outbox: HarnessDomainOutbox;
}

/** Stable identity used to read one transactional outbox record. */
export interface FindCommittedOutboxParams {
  /** Stable committed event identity. */
  eventId: string;
}

/** Parameters for marking actual BullMQ acceptance of one committed event. */
export interface MarkHarnessPublicationPublishedParams {
  /** Stable committed event identity. */
  eventId: string;
  /** Expected root generation read before queue insertion. */
  rootJobId: string;
  /** Deterministic BullMQ job identity returned by the queue. */
  dispatchJobId: string;
  /** Publication completion timestamp. */
  publishedAt: Date;
}

/** Parameters for permanently rejecting an event before queue insertion. */
export interface MarkHarnessPublicationFailedParams {
  /** Stable committed event identity. */
  eventId: string;
  /** Expected root generation read before terminal validation. */
  rootJobId: string;
  /** Durable failure timestamp. */
  failedAt: Date;
  /** Bounded server-owned diagnostic; transient queue failures do not use this path. */
  error: string;
}
