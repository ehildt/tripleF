import { describe, expect, it } from 'vitest';

import { createDomainUnitExecutionRecordFixture } from '../test-fixtures/create-domain-unit-execution-record.fixture.js';

import { createDomainUnitExecutionSnapshot } from './create-domain-unit-execution-snapshot.helper.js';

describe('createDomainUnitExecutionSnapshot', () => {
  it('retains internal results and effects while excluding binary buffers', () => {
    const record = createDomainUnitExecutionRecordFixture();

    const snapshot = createDomainUnitExecutionSnapshot(record);

    expect(snapshot.result).toMatchObject({
      unitId: 'vision-1',
      status: 'done',
      toolResults: [{ toolName: 'pproc', result: { variant: 'denoised' } }],
      usage: { inputTokens: 12, outputTokens: 4 },
      effects: {
        processedMeta: [
          { name: 'image.png', type: 'image/png', hash: 'hash-1' },
        ],
        visionContent: '{"description":"red image"}',
      },
    });
    expect(snapshot.result.effects).not.toHaveProperty('buffers');
    expect(record.result.effects?.buffers?.[0]).toEqual(Buffer.from('image'));
  });

  it('rejects non-JSON tool results before persistence', () => {
    const record = createDomainUnitExecutionRecordFixture();
    record.result.toolResults[0].result = new Uint8Array([1, 2]);

    expect(() => createDomainUnitExecutionSnapshot(record)).toThrow(
      'Domain unit execution result is not serializable',
    );
  });

  it('rejects identity drift between result and event', () => {
    const record = createDomainUnitExecutionRecordFixture();
    record.event.unitId = 'other-unit';

    expect(() => createDomainUnitExecutionSnapshot(record)).toThrow(
      'Domain unit execution snapshot identity mismatch',
    );
  });
});
