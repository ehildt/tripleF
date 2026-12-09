import { isDeepStrictEqual } from 'node:util';

import { DomainOutputEventSchema } from '@triplef/agent/schemas';

import type { DomainUnitExecutionRecord } from '../../domain-execution-record.model.js';
import { HarnessDomainUnitExecutionSnapshotSchema } from '../domain-unit-execution-snapshot.schema.js';

import type { RestoreDomainUnitRecordParams } from './restore-domain-unit-record.helper.types.js';

/** Validate persisted identities, exact output descriptor, and handoff payload. */
export function restoreDomainUnitRecord(
  params: RestoreDomainUnitRecordParams,
): DomainUnitExecutionRecord {
  const { unit, handoff, definition, receipt } = params;

  if (unit.state !== 'done' || !unit.outputRef || unit.executionResult === null)
    throw new Error(
      `Durable domain unit ${unit.unitId} has no complete result`,
    );

  const snapshot = HarnessDomainUnitExecutionSnapshotSchema.parse(
    unit.executionResult,
  );

  const event = DomainOutputEventSchema.parse(snapshot.event);
  const descriptor = definition.produces.find(
    (candidate) =>
      candidate.dataType === event.outputType &&
      candidate.schemaVersion === event.schemaVersion,
  );

  if (
    !descriptor ||
    definition.domain !== unit.domain ||
    event.requestId !== params.requestId ||
    event.unitId !== unit.unitId ||
    event.domain !== unit.domain ||
    snapshot.result.unitId !== unit.unitId ||
    snapshot.result.domain !== unit.domain ||
    event.outputRef !== unit.outputRef ||
    handoff.requestId !== params.requestId ||
    handoff.producerUnitId !== unit.unitId ||
    handoff.producerDomain !== unit.domain ||
    handoff.outputType !== event.outputType ||
    handoff.schemaVersion !== event.schemaVersion ||
    handoff.outputRef !== unit.outputRef ||
    (receipt !== undefined &&
      (receipt.requestId !== params.requestId ||
        receipt.unitId !== unit.unitId ||
        receipt.eventId !== event.eventId ||
        receipt.outputRef !== unit.outputRef))
  )
    throw new Error(
      `Durable domain result identity mismatch for ${unit.unitId}`,
    );

  const output = descriptor.schema.parse(snapshot.result.output);

  if (!isDeepStrictEqual(handoff.payload, output))
    throw new Error(
      `Durable domain handoff payload mismatch for ${unit.unitId}`,
    );

  const result: DomainUnitExecutionRecord['result'] = {
    ...snapshot.result,
    domain: definition.domain,
    output,
  };
  return { result, event };
}
