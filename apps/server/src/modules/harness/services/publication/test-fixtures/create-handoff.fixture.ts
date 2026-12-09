import {
  type HarnessDomainHandoff,
  Prisma,
} from '../../../../../generated/prisma/client.js';
import type { CommitHandoffParams } from '../handoff.repository.types.js';

/** Durable handoff matching the supplied commit exactly. */
export function createHandoffFixture(
  params: CommitHandoffParams,
): HarnessDomainHandoff {
  return {
    requestId: params.envelope.requestId,
    producerUnitId: params.envelope.unitId,
    producerDomain: params.envelope.domain,
    outputType: params.envelope.outputType,
    schemaVersion: params.envelope.schemaVersion,
    outputRef: params.envelope.outputRef,
    sessionId: params.sessionId ?? null,
    conversationId: params.conversationId ?? null,
    payload: params.payload as Prisma.JsonValue,
    createdAt: new Date(params.envelope.createdAt),
    expiresAt: new Date(params.envelope.expiresAt),
  };
}
