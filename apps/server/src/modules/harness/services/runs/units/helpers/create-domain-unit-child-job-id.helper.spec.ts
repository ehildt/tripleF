import { createDomainUnitChildJobId } from './create-domain-unit-child-job-id.helper.js';

describe('createDomainUnitChildJobId', () => {
  it('creates deterministic BullMQ-safe identities', () => {
    const params = {
      requestId: 'request:with/separators',
      rootJobId: 'root-1',
      unitId: 'research-1',
      activation: 'subscription',
    } as const;

    const first = createDomainUnitChildJobId(params);
    expect(first).toBe(createDomainUnitChildJobId(params));
    expect(first).toMatch(/^domain-unit-[a-f0-9]{64}$/);
    expect(first).not.toContain(':');
  });

  it('scopes identities by request, unit, and activation', () => {
    const params = {
      requestId: 'request-1',
      rootJobId: 'root-1',
      unitId: 'research-1',
      activation: 'classifier',
    } as const;
    const initial = createDomainUnitChildJobId(params);

    expect(
      createDomainUnitChildJobId({ ...params, requestId: 'request-2' }),
    ).not.toBe(initial);
    expect(
      createDomainUnitChildJobId({ ...params, rootJobId: 'root-2' }),
    ).not.toBe(initial);
    expect(
      createDomainUnitChildJobId({ ...params, unitId: 'research-2' }),
    ).not.toBe(initial);
    expect(
      createDomainUnitChildJobId({ ...params, activation: 'subscription' }),
    ).not.toBe(initial);
  });
});
