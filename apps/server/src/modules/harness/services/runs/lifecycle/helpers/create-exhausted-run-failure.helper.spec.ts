import type { Job } from 'bullmq';

import { createExhaustedRunFailure } from './create-exhausted-run-failure.helper.js';

function createJob(
  data: unknown,
  failedReason = 'provider unavailable',
): Job<unknown> {
  return {
    id: 'root-1',
    attemptsMade: 3,
    data,
    failedReason,
  } as Job<unknown>;
}

describe('createExhaustedRunFailure', () => {
  it('targets the exhausted parent root job and attempt', () => {
    expect(
      createExhaustedRunFailure(
        createJob({
          kind: 'parent-request',
          requestId: 'request-1',
          meta: [],
          filters: {},
        }),
      ),
    ).toEqual({
      requestId: 'request-1',
      rootJobId: 'root-1',
      attempt: 3,
      status: 'failed',
    });
  });

  it('preserves cancellation as a non-error terminal state', () => {
    expect(
      createExhaustedRunFailure(
        createJob(
          {
            kind: 'parent-request',
            requestId: 'request-1',
            meta: [],
            filters: {},
          },
          'canceled by user',
        ),
      )?.status,
    ).toBe('cancelled');
  });

  it('returns no durable transition for malformed payloads or root IDs', () => {
    expect(
      createExhaustedRunFailure(createJob({ kind: 'parent-request' })),
    ).toBeNull();
    expect(
      createExhaustedRunFailure({
        ...createJob({
          kind: 'parent-request',
          requestId: 'request-1',
          meta: [],
          filters: {},
        }),
        id: undefined,
      } as Job<unknown>),
    ).toBeNull();
  });

  it('does not finish the root run for a child job failure', () => {
    expect(
      createExhaustedRunFailure(
        createJob({
          kind: 'domain-unit',
          requestId: 'request-1',
          rootJobId: 'root-1',
          unitId: 'unit-1',
          attempt: 1,
        }),
      ),
    ).toBeNull();
  });
});
