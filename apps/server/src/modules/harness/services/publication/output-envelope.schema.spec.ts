import { describe, expect, it } from 'vitest';

import { HarnessDomainOutputEnvelopeSchema } from './output-envelope.schema.js';

function createEnvelope() {
  return {
    eventId: 'req-1:unit-1:research.result:v1',
    requestId: 'req-1',
    unitId: 'unit-1',
    domain: 'research',
    outputType: 'research.result',
    schemaVersion: 1,
    outputRef: 'req-1/unit-1/research.result',
    occurredAt: '2026-12-09T10:00:00.000Z',
    createdAt: '2026-12-09T10:00:01.000Z',
    expiresAt: '2026-12-10T10:00:01.000Z',
  };
}

describe('HarnessDomainOutputEnvelopeSchema', () => {
  it('retains the event identity and adds durable creation/expiration timestamps', () => {
    const envelope = createEnvelope();

    expect(HarnessDomainOutputEnvelopeSchema.parse(envelope)).toEqual(envelope);
  });

  it('requires expiration to follow creation', () => {
    expect(
      HarnessDomainOutputEnvelopeSchema.safeParse({
        ...createEnvelope(),
        expiresAt: createEnvelope().createdAt,
      }).success,
    ).toBe(false);
  });

  it('requires both durable timestamps', () => {
    const withoutCreation: Partial<ReturnType<typeof createEnvelope>> =
      createEnvelope();
    const withoutExpiration: Partial<ReturnType<typeof createEnvelope>> =
      createEnvelope();
    delete withoutCreation.createdAt;
    delete withoutExpiration.expiresAt;

    expect(
      HarnessDomainOutputEnvelopeSchema.safeParse(withoutCreation).success,
    ).toBe(false);
    expect(
      HarnessDomainOutputEnvelopeSchema.safeParse(withoutExpiration).success,
    ).toBe(false);
  });
});
