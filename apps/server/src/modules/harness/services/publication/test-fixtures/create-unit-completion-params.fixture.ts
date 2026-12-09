import { createDomainUnitExecutionSnapshot } from '../../execution/durable/helpers/create-domain-unit-execution-snapshot.helper.js';
import { createDomainUnitExecutionRecordFixture } from '../../execution/durable/test-fixtures/create-domain-unit-execution-record.fixture.js';
import type { CommitHarnessDomainUnitCompletionParams } from '../unit-completion.service.types.js';

import { createOutputCommitParamsFixture } from './create-output-commit-params.fixture.js';

/** Valid internal result and public output aligned to one producer completion. */
export function createUnitCompletionParamsFixture(): CommitHarnessDomainUnitCompletionParams {
  const base = createOutputCommitParamsFixture();
  const record = createDomainUnitExecutionRecordFixture();
  record.result.unitId = 'unit-1';
  record.result.domain = 'research';
  record.result.outputRef = base.envelope.outputRef;
  record.result.output = base.payload;
  record.result.toolResults = [
    { toolName: 'research', result: { source: 'internal' } },
  ];
  record.result.effects = undefined;
  const alignedRecord = {
    ...record,
    event: {
      eventId: base.envelope.eventId,
      requestId: base.envelope.requestId,
      unitId: base.envelope.unitId,
      domain: base.envelope.domain,
      outputType: base.envelope.outputType,
      schemaVersion: base.envelope.schemaVersion,
      outputRef: base.envelope.outputRef,
      occurredAt: base.envelope.occurredAt,
    },
  };
  return {
    ...base,
    attempt: 1,
    executionAttempt: 1,
    snapshot: createDomainUnitExecutionSnapshot(alignedRecord),
  };
}
