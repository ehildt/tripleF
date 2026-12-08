import { describe, expect, it } from 'vitest';

import type { DomainOutputEvent } from './domain-output-event.schema.js';
import { DomainOutputEventSchema } from './domain-output-event.schema.js';

function makeEvent(): DomainOutputEvent {
  return {
    eventId: 'event-vision-1',
    requestId: 'request-1',
    unitId: 'vision-main',
    domain: 'vision',
    outputType: 'vision.describe',
    schemaVersion: 1,
    outputRef: 'request-1/vision-main/vision.describe',
    occurredAt: '2026-12-08T15:00:00.000Z',
  };
}

describe('DomainOutputEventSchema', () => {
  it('accepts a correlated, versioned output reference', () => {
    expect(DomainOutputEventSchema.parse(makeEvent())).toEqual(makeEvent());
  });

  it('rejects non-positive schema versions and unnamespaced output types', () => {
    expect(DomainOutputEventSchema.safeParse({ ...makeEvent(), schemaVersion: 0 }).success).toBe(false);
    expect(DomainOutputEventSchema.safeParse({ ...makeEvent(), outputType: 'vision' }).success).toBe(false);
  });

  it('rejects embedded payloads instead of silently carrying output data', () => {
    const result = DomainOutputEventSchema.safeParse({
      ...makeEvent(),
      payload: { result: 'must stay outside the event' },
    });
    expect(result.success).toBe(false);
  });
});
