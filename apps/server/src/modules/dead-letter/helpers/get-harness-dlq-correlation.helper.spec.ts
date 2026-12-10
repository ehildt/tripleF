import { describe, expect, it } from 'vitest';

import { getHarnessDlqCorrelation } from './get-harness-dlq-correlation.helper.js';

describe('getHarnessDlqCorrelation', () => {
  it('correlates a parent by its actual root job ID', () => {
    expect(
      getHarnessDlqCorrelation({
        jobId: 'root-1',
        payload: {
          kind: 'parent-request',
          requestId: 'request-1',
          meta: [],
          filters: {},
        },
      }),
    ).toEqual({ requestId: 'request-1', rootJobId: 'root-1' });
  });

  it('uses authoritative child identity instead of a technical child name', () => {
    expect(
      getHarnessDlqCorrelation({
        jobId: 'child-1',
        payload: {
          kind: 'domain-unit',
          requestId: 'request-1',
          rootJobId: 'root-1',
          unitId: 'research-1',
          attempt: 1,
        },
      }),
    ).toEqual({ requestId: 'request-1', rootJobId: 'root-1' });
  });

  it('rejects pre-envelope parents and unknown job kinds', () => {
    expect(
      getHarnessDlqCorrelation({
        jobId: 'root-legacy',
        payload: {
          meta: [],
          filters: { requestId: 'request-legacy' },
        },
      }),
    ).toBeNull();
    expect(
      getHarnessDlqCorrelation({ payload: { kind: 'unknown' } }),
    ).toBeNull();
  });
});
