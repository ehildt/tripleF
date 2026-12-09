import { describe, expect, it } from 'vitest';

import { HarnessDomainUnitChildReceiptSchema } from '../domain-unit-child-receipt.schema.js';
import { createDomainUnitExecutionRecordFixture } from '../test-fixtures/create-domain-unit-execution-record.fixture.js';

import { createDomainUnitChildReceipt } from './create-domain-unit-child-receipt.helper.js';

describe('createDomainUnitChildReceipt', () => {
  it('returns only stable identities and the durable output reference', () => {
    const receipt = createDomainUnitChildReceipt({
      requestId: 'req-1',
      rootJobId: 'root-1',
      record: createDomainUnitExecutionRecordFixture(),
    });

    expect(receipt).toEqual({
      requestId: 'req-1',
      rootJobId: 'root-1',
      unitId: 'vision-1',
      eventId: 'req-1:vision-1:vision.result:v1',
      outputRef: 'req-1/vision-1/vision.result',
    });
    expect(receipt).not.toHaveProperty('output');
    expect(receipt).not.toHaveProperty('toolResults');
  });

  it('strictly rejects embedded output data', () => {
    const receipt = createDomainUnitChildReceipt({
      requestId: 'req-1',
      rootJobId: 'root-1',
      record: createDomainUnitExecutionRecordFixture(),
    });

    expect(() =>
      HarnessDomainUnitChildReceiptSchema.parse({
        ...receipt,
        output: { description: 'not allowed' },
      }),
    ).toThrow();
  });
});
