import { describe, expect, it } from 'vitest';

import type { Prisma } from '../../../../../../generated/prisma/client.js';
import { createDomainDefinitionFixture } from '../test-fixtures/create-domain-definition.fixture.js';
import { createDomainUnitExecutionRecordFixture } from '../test-fixtures/create-domain-unit-execution-record.fixture.js';

import { createDomainUnitChildReceipt } from './create-domain-unit-child-receipt.helper.js';
import { createDomainUnitExecutionSnapshot } from './create-domain-unit-execution-snapshot.helper.js';
import { restoreDomainUnitRecord } from './restore-domain-unit-record.helper.js';
import type { RestoreDomainUnitRecordParams } from './restore-domain-unit-record.helper.types.js';

function createParams(): RestoreDomainUnitRecordParams {
  const record = createDomainUnitExecutionRecordFixture();
  return {
    requestId: 'req-1',
    unit: {
      unitId: 'vision-1',
      domain: 'vision',
      state: 'done',
      outputRef: record.event.outputRef,
      executionResult: createDomainUnitExecutionSnapshot(
        record,
      ) as unknown as Prisma.JsonValue,
    },
    handoff: {
      requestId: 'req-1',
      producerUnitId: 'vision-1',
      producerDomain: 'vision',
      outputType: 'vision.result',
      schemaVersion: 1,
      outputRef: record.event.outputRef,
      payload: record.result.output as Prisma.JsonValue,
    },
    definition: createDomainDefinitionFixture(),
    receipt: createDomainUnitChildReceipt({
      requestId: 'req-1',
      rootJobId: 'root-1',
      record,
    }),
  };
}

describe('restoreDomainUnitRecord', () => {
  it('restores a descriptor-validated internal result and event', () => {
    const params = createParams();

    const record = restoreDomainUnitRecord(params);

    expect(record.result).toMatchObject({
      unitId: 'vision-1',
      domain: 'vision',
      status: 'done',
      output: { operation: 'describe', description: 'red image' },
      usage: { inputTokens: 12, outputTokens: 4 },
    });
    expect(record.event.eventId).toBe('req-1:vision-1:vision.result:v1');
  });

  it('rejects a handoff payload that differs from the validated output', () => {
    const params = createParams();
    params.handoff.payload = {
      operation: 'describe',
      description: 'other',
    };

    expect(() => restoreDomainUnitRecord(params)).toThrow(
      'Durable domain handoff payload mismatch for vision-1',
    );
  });

  it('rejects an incompatible exact-version descriptor', () => {
    const params = createParams();
    const snapshot = cloneSnapshot();
    snapshot.event.schemaVersion = 2;
    params.unit.executionResult = snapshot as unknown as Prisma.JsonValue;
    params.handoff.schemaVersion = 2;

    expect(() => restoreDomainUnitRecord(params)).toThrow(
      'Durable domain result identity mismatch for vision-1',
    );
  });

  it('rejects a receipt that points at another output', () => {
    const params = createParams();
    if (params.receipt)
      params.receipt.outputRef = 'req-1/vision-1/other.result';

    expect(() => restoreDomainUnitRecord(params)).toThrow(
      'Durable domain result identity mismatch for vision-1',
    );
  });
});

function cloneSnapshot() {
  return structuredClone(
    createDomainUnitExecutionSnapshot(createDomainUnitExecutionRecordFixture()),
  );
}
