import { describe, expect, it } from 'vitest';

import { createOutputDispatchJobId } from './create-output-dispatch-job-id.helper.js';

describe('createOutputDispatchJobId', () => {
  it('derives a stable non-numeric BullMQ-safe ID from event and root generation', () => {
    const params = {
      eventId: 'req-1:unit-1:research.result:v1',
      rootJobId: 'root-1',
    };

    const first = createOutputDispatchJobId(params);
    const replay = createOutputDispatchJobId(params);

    expect(first).toBe(replay);
    expect(first).toMatch(/^output-dispatch-[a-f0-9]{64}$/);
    expect(first).not.toContain(':');
    expect(Number.isNaN(Number(first))).toBe(true);
  });

  it('changes the ID when the stable event identity changes', () => {
    expect(
      createOutputDispatchJobId({ eventId: 'event-1', rootJobId: 'root-1' }),
    ).not.toBe(
      createOutputDispatchJobId({ eventId: 'event-2', rootJobId: 'root-1' }),
    );
  });

  it('changes the ID for an edited fresh-root generation', () => {
    expect(
      createOutputDispatchJobId({ eventId: 'event-1', rootJobId: 'root-1' }),
    ).not.toBe(
      createOutputDispatchJobId({ eventId: 'event-1', rootJobId: 'root-2' }),
    );
  });
});
