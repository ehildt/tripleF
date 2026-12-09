import { describe, expect, it } from 'vitest';

import { createDomainUnitExecutionRecordFixture } from '../test-fixtures/create-domain-unit-execution-record.fixture.js';

import { createDomainUnitChildReceipt } from './create-domain-unit-child-receipt.helper.js';
import { indexDomainUnitChildReceipts } from './index-domain-unit-child-receipts.helper.js';

function createReceipt() {
  return createDomainUnitChildReceipt({
    requestId: 'req-1',
    rootJobId: 'root-1',
    record: createDomainUnitExecutionRecordFixture(),
  });
}

describe('indexDomainUnitChildReceipts', () => {
  it('accepts and deduplicates identical direct child receipts', () => {
    const receipts = indexDomainUnitChildReceipts({
      requestId: 'req-1',
      rootJobId: 'root-1',
      values: [createReceipt(), createReceipt()],
    });

    expect(receipts.size).toBe(1);
    expect(receipts.get('vision-1')?.eventId).toBe(
      'req-1:vision-1:vision.result:v1',
    );
  });

  it('ignores non-receipt output-dispatch child results', () => {
    const receipts = indexDomainUnitChildReceipts({
      requestId: 'req-1',
      rootJobId: 'root-1',
      values: [
        {
          requestId: 'req-1',
          eventId: 'event-1',
          outputRef: 'req-1/vision-1/vision.result',
          matched: 1,
          dispatched: 1,
        },
        null,
        createReceipt(),
      ],
    });

    expect(receipts.size).toBe(1);
    expect(receipts.get('vision-1')).toBeDefined();
  });

  it('rejects receipt parent identity mismatch', () => {
    expect(() =>
      indexDomainUnitChildReceipts({
        requestId: 'req-1',
        rootJobId: 'other-root',
        values: [createReceipt()],
      }),
    ).toThrow('Domain child receipt parent identity mismatch');
  });

  it('rejects conflicting receipts for one unit', () => {
    const other = { ...createReceipt(), eventId: 'other-event' };
    expect(() =>
      indexDomainUnitChildReceipts({
        requestId: 'req-1',
        rootJobId: 'root-1',
        values: [createReceipt(), other],
      }),
    ).toThrow('Conflicting domain child receipts for vision-1');
  });
});
