import { describe, expect, it } from 'vitest';

import { normalizeHarnessJobPayload } from './normalize-harness-job-payload.helper.js';

describe('normalizeHarnessJobPayload', () => {
  it('normalizes a legacy parent payload through filters.requestId', () => {
    expect(
      normalizeHarnessJobPayload({
        meta: [],
        filters: { requestId: 'legacy-req', model: 'model' },
      }),
    ).toEqual({
      kind: 'parent-request',
      requestId: 'legacy-req',
      meta: [],
      filters: { requestId: 'legacy-req', model: 'model' },
    });
  });

  it('does not derive request identity when legacy filters omit it', () => {
    expect(() =>
      normalizeHarnessJobPayload({ meta: [], filters: {} }),
    ).toThrow();
  });

  it('preserves an already discriminated payload', () => {
    const payload = {
      kind: 'response-completion',
      requestId: 'req-1',
      rootJobId: 'job-1',
    };

    expect(normalizeHarnessJobPayload(payload)).toEqual(payload);
  });
});
