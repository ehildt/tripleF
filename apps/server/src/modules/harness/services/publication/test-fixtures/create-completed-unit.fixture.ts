import {
  type HarnessDomainUnit,
  Prisma,
} from '../../../../../generated/prisma/client.js';
import type { HarnessDomainUnitExecutionSnapshot } from '../../execution/durable/domain-unit-execution-snapshot.schema.js';
import type { CommitHarnessDomainUnitCompletionParams } from '../unit-completion.service.types.js';

/** Fully durable done-unit state matching one internal execution snapshot. */
export function createCompletedUnitFixture(
  params: CommitHarnessDomainUnitCompletionParams,
  snapshot: HarnessDomainUnitExecutionSnapshot = params.snapshot,
): HarnessDomainUnit {
  return {
    requestId: params.envelope.requestId,
    unitId: params.envelope.unitId,
    domain: params.envelope.domain,
    task: 'research task',
    input: null,
    position: 0,
    required: true,
    activation: 'classifier',
    state: 'done',
    childJobId: null,
    outputRef: params.envelope.outputRef,
    executionResult: snapshot as unknown as Prisma.JsonValue,
    error: null,
    queuedAt: new Date(params.envelope.createdAt),
    dispatchedAt: new Date(params.envelope.createdAt),
    executionAttempt: 1,
    createdAt: new Date(params.envelope.createdAt),
    updatedAt: new Date(params.envelope.createdAt),
  };
}
