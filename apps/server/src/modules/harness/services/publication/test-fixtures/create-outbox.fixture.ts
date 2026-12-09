import {
  type HarnessDomainOutbox,
  Prisma,
} from '../../../../../generated/prisma/client.js';
import type { CommitOutboxParams } from '../outbox.repository.types.js';

/** Unresolved outbox record matching the supplied commit exactly. */
export function createOutboxFixture(
  params: CommitOutboxParams,
): HarnessDomainOutbox {
  return {
    eventId: params.envelope.eventId,
    requestId: params.envelope.requestId,
    rootJobId: params.rootJobId,
    handoffRef: params.envelope.outputRef,
    dispatchJobId: null,
    envelope: params.envelope as Prisma.JsonValue,
    publishedAt: null,
    failedAt: null,
    lastError: null,
    createdAt: new Date(params.envelope.createdAt),
  };
}
