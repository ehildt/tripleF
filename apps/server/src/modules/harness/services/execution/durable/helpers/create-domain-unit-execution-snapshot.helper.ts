import { isSerializableJsonValue } from '../../../../jobs/helpers/is-serializable-json-value.helper.js';
import type { DomainUnitExecutionRecord } from '../../domain-execution-record.model.js';
import {
  type HarnessDomainUnitExecutionSnapshot,
  HarnessDomainUnitExecutionSnapshotSchema,
} from '../domain-unit-execution-snapshot.schema.js';

/** Project one successful execution into internal JSON, excluding image bytes. */
export function createDomainUnitExecutionSnapshot(
  record: DomainUnitExecutionRecord,
): HarnessDomainUnitExecutionSnapshot {
  const { effects: originalEffects, ...result } = record.result;
  const effects = { ...originalEffects };
  delete effects.buffers;
  const value = {
    event: record.event,
    result: {
      ...result,
      ...(Object.keys(effects).length > 0 ? { effects } : {}),
    },
  };

  if (!isSerializableJsonValue(value))
    throw new Error('Domain unit execution result is not serializable');

  return HarnessDomainUnitExecutionSnapshotSchema.parse(
    JSON.parse(JSON.stringify(value)) as unknown,
  );
}
