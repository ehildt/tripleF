import type {
  HarnessDomainHandoff,
  Prisma,
} from '../../../../generated/prisma/client.js';

import type { HarnessDomainOutputEnvelope } from './output-envelope.schema.js';

/** Durable state required to create or match one domain handoff. */
export interface CommitHandoffParams {
  /** Durable event with creation and expiration timestamps. */
  envelope: HarnessDomainOutputEnvelope;
  /** Descriptor-validated plain JSON handoff payload. */
  payload: Prisma.InputJsonValue;
  /** Optional session scope for session-free requests. */
  sessionId?: string;
  /** Optional conversation scope. */
  conversationId?: string;
}

/** Result of creating or matching a durable handoff. */
export interface CommitHandoffResult {
  /** Whether this operation inserted the handoff. */
  created: boolean;
  /** Committed durable handoff. */
  handoff: HarnessDomainHandoff;
}

/** Exact descriptor identity used to read an existing transactional handoff. */
export interface FindCommittedHandoffParams {
  /** Originating request identity. */
  requestId: string;
  /** Producing execution unit. */
  producerUnitId: string;
  /** Stable output data type. */
  outputType: string;
  /** Exact producer schema version. */
  schemaVersion: number;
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
