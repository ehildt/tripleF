import type { CompiledDomainUnit } from '../../helpers/planning/compile-domain-plan.helper.types.js';

import type { DomainUnitExecutionRecord } from './domain-execution-record.model.js';

/** Validate record identity and reject duplicate parent output/event references. */
export function assertUniqueDomainRecord(
  unit: CompiledDomainUnit,
  record: DomainUnitExecutionRecord,
  outputRefs: ReadonlySet<string>,
  eventIds: ReadonlySet<string>,
): void {
  const { result, event } = record;

  if (
    result.unitId !== unit.id ||
    event.unitId !== unit.id ||
    result.domain !== unit.domain ||
    event.domain !== unit.domain ||
    result.outputRef !== event.outputRef
  )
    throw new Error(`Domain result identity mismatch for unit ${unit.id}`);

  if (outputRefs.has(result.outputRef))
    throw new Error(`Duplicate domain output reference: ${result.outputRef}`);

  if (eventIds.has(event.eventId))
    throw new Error(`Duplicate domain output event: ${event.eventId}`);
}
