import type { Job } from 'bullmq';

import { createHarnessParentInputHash } from '../../helpers/create-harness-parent-input-hash.helper.js';

import { createHarnessRunStart } from './create-harness-run-start.helper.js';

function createJob(overrides: Partial<Job<unknown>> = {}): Job<unknown> {
  return {
    id: 'root-1',
    attemptsMade: 2,
    data: {
      kind: 'parent-request',
      requestId: 'request-1',
      meta: [],
      filters: {},
    },
    ...overrides,
  } as Job<unknown>;
}

describe('createHarnessRunStart', () => {
  it('uses payload identity and the next one-based attempt', () => {
    expect(createHarnessRunStart(createJob())).toEqual({
      requestId: 'request-1',
      rootJobId: 'root-1',
      attempt: 3,
      inputHash: createHarnessParentInputHash(createJob().data),
      parentPayload: {
        kind: 'parent-request',
        requestId: 'request-1',
        meta: [],
        filters: {},
      },
    });
  });

  it('rejects malformed payloads and missing root IDs', () => {
    expect(() =>
      createHarnessRunStart(createJob({ data: { kind: 'parent-request' } })),
    ).toThrow();
    expect(() => createHarnessRunStart(createJob({ id: undefined }))).toThrow();
  });

  it('rejects non-parent jobs', () => {
    expect(() =>
      createHarnessRunStart(
        createJob({
          data: {
            kind: 'domain-unit',
            requestId: 'request-1',
            rootJobId: 'root-1',
            unitId: 'unit-1',
            attempt: 1,
          },
        }),
      ),
    ).toThrow('Harness context requires a parent-request job');
  });
});
