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

/** Parameters for reading one unexpired output by reference. */
export interface FindHarnessDomainHandoffParams {
  /** Originating request identity. */
  requestId: string;
  /** Logical output reference carried by consumers. */
  outputRef: string;
  /** Current time used for the strict expiration boundary. */
  now: Date;
}

/** Parameters for marking actual BullMQ acceptance of one committed event. */
export interface MarkHarnessPublicationPublishedParams {
  /** Stable committed event identity. */
  eventId: string;
  /** Deterministic BullMQ job identity returned by the queue. */
  dispatchJobId: string;
  /** Publication completion timestamp. */
  publishedAt: Date;
}

/** Parameters for permanently rejecting an event before queue insertion. */
export interface MarkHarnessPublicationFailedParams {
  /** Stable committed event identity. */
  eventId: string;
  /** Durable failure timestamp. */
  failedAt: Date;
  /** Bounded server-owned diagnostic; transient queue failures do not use this path. */
  error: string;
}

/** Parameters for an exact-version producer dependency read. */
export interface FindHarnessDomainProducerHandoffParams {
  /** Originating request identity. */
  requestId: string;
  /** Producing execution unit. */
  producerUnitId: string;
  /** Stable output data type. */
  outputType: string;
  /** Exact producer schema version. */
  schemaVersion: number;
  /** Current time used for the strict expiration boundary. */
  now: Date;
}
