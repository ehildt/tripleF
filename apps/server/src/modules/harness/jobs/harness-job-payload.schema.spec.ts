import { describe, expect, it } from 'vitest';

import { HarnessQueueJobPayloadSchema } from './harness-job-payload.schema.js';

describe('HarnessQueueJobPayloadSchema', () => {
  it.each([
    {
      kind: 'parent-request',
      requestId: 'req-1',
      meta: [],
      filters: { requestId: 'req-1', model: 'model' },
    },
    {
      kind: 'domain-unit',
      requestId: 'req-1',
      rootJobId: 'job-1',
      unitId: 'research-1',
      attempt: 1,
    },
    {
      kind: 'output-dispatch',
      requestId: 'req-1',
      rootJobId: 'job-1',
      eventId: 'event-1',
      producerUnitId: 'research-1',
      outputType: 'research.result',
      schemaVersion: 1,
      outputRef: 'req-1/research-1/research.result',
    },
    {
      kind: 'response-completion',
      requestId: 'req-1',
      rootJobId: 'job-1',
    },
  ])('accepts the serializable $kind payload', (payload) => {
    expect(HarnessQueueJobPayloadSchema.parse(payload)).toEqual(payload);
  });

  it('rejects an unknown kind, missing request identity, and pre-envelope parents', () => {
    expect(() =>
      HarnessQueueJobPayloadSchema.parse({ kind: 'unknown', requestId: 'r' }),
    ).toThrow();
    expect(() =>
      HarnessQueueJobPayloadSchema.parse({
        kind: 'domain-unit',
        rootJobId: 'job-1',
        unitId: 'research-1',
        attempt: 1,
      }),
    ).toThrow();
    expect(() =>
      HarnessQueueJobPayloadSchema.parse({
        kind: 'domain-unit',
        requestId: 'req-1',
        rootJobId: 'job-1',
        unitId: 'research-1',
      }),
    ).toThrow();
    expect(() =>
      HarnessQueueJobPayloadSchema.parse({
        meta: [],
        filters: { requestId: 'legacy-request' },
      }),
    ).toThrow();
  });

  it('rejects non-serializable values and undeclared context fields', () => {
    expect(() =>
      HarnessQueueJobPayloadSchema.parse({
        kind: 'parent-request',
        requestId: 'req-1',
        meta: [],
        filters: { buffer: Buffer.from('bytes') },
      }),
    ).toThrow();
    expect(() =>
      HarnessQueueJobPayloadSchema.parse({
        kind: 'domain-unit',
        requestId: 'req-1',
        rootJobId: 'job-1',
        unitId: 'research-1',
        attempt: 1,
        context: { steps: new Map() },
      }),
    ).toThrow();
  });
});
