import { describe, expect, it, vi } from 'vitest';

import { HARNESS_QUEUE } from '../../../queue/constants/queue.constants.js';
import type { DeadLetterRepository } from '../dead-letter.repository.js';

import { createReinstatementRecord } from './test-fixtures/create-reinstatement-record.fixture.js';
import { JobReinstatementService } from './job-reinstatement.service.js';
import type { ReinstatementRepository } from './reinstatement.repository.js';
import type { ReinstatementClaimService } from './reinstatement-claim.service.js';
import type { ReinstatementLeaseService } from './reinstatement-lease.service.js';

const buildService = () => {
  const repository = {
    findById: vi.fn(),
    findReinstatable: vi.fn(),
  };
  const claims = { reinstate: vi.fn().mockResolvedValue(true) };
  const leases = { recoverExpiredClaims: vi.fn().mockResolvedValue(undefined) };
  const service = new JobReinstatementService(
    repository as unknown as DeadLetterRepository,
    repository as unknown as ReinstatementRepository,
    claims as unknown as ReinstatementClaimService,
    leases as unknown as ReinstatementLeaseService,
  );

  return { service, repository, claims, leases };
};

describe('JobReinstatementService', () => {
  it('recovers expired claims before selecting explicit records', async () => {
    const { service, repository, claims, leases } = buildService();
    vi.mocked(repository.findById).mockResolvedValue(
      createReinstatementRecord(),
    );

    await expect(service.reinstate({ ids: ['dlq-1'] })).resolves.toEqual({
      restored: 1,
      ids: ['dlq-1'],
    });

    expect(leases.recoverExpiredClaims).toHaveBeenCalledOnce();
    expect(repository.findById).toHaveBeenCalledWith('dlq-1');
    expect(claims.reinstate).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'dlq-1' }),
    );
    expect(
      leases.recoverExpiredClaims.mock.invocationCallOrder[0],
    ).toBeLessThan(vi.mocked(repository.findById).mock.invocationCallOrder[0]);
  });

  it('skips records that are not failed or cleared', async () => {
    const { service, repository, claims } = buildService();
    vi.mocked(repository.findById).mockResolvedValue(
      createReinstatementRecord({ status: 'Active' }),
    );

    await expect(service.reinstate({ ids: ['dlq-1'] })).resolves.toEqual({
      restored: 0,
      ids: [],
    });
    expect(claims.reinstate).not.toHaveBeenCalled();
  });

  it('skips IDs that no longer exist', async () => {
    const { service, repository, claims } = buildService();
    vi.mocked(repository.findById).mockResolvedValue(null);

    await expect(service.reinstate({ ids: ['missing'] })).resolves.toEqual({
      restored: 0,
      ids: [],
    });
    expect(claims.reinstate).not.toHaveBeenCalled();
  });

  it('accepts cleared records for claiming', async () => {
    const { service, repository, claims } = buildService();
    const cleared = createReinstatementRecord({ status: 'Cleared' });
    vi.mocked(repository.findById).mockResolvedValue(cleared);

    await expect(service.reinstate({ ids: ['dlq-1'] })).resolves.toEqual({
      restored: 1,
      ids: ['dlq-1'],
    });
    expect(claims.reinstate).toHaveBeenCalledWith(cleared);
  });

  it('selects the eligible failed batch with the requested limit', async () => {
    const { service, repository } = buildService();
    vi.mocked(repository.findReinstatable).mockResolvedValue([
      createReinstatementRecord({ id: 'a' }),
      createReinstatementRecord({ id: 'b' }),
    ]);

    const result = await service.reinstate({ batchSize: 25 });

    expect(repository.findReinstatable).toHaveBeenCalledWith(
      expect.objectContaining({
        limit: 25,
        queueName: HARNESS_QUEUE,
        excludedKinds: [
          'domain-unit',
          'output-dispatch',
          'response-completion',
        ],
      }),
    );
    expect(result).toEqual({ restored: 2, ids: ['a', 'b'] });
  });

  it('defaults the batch size to 10', async () => {
    const { service, repository } = buildService();
    vi.mocked(repository.findReinstatable).mockResolvedValue([]);

    await service.reinstate({});

    expect(repository.findReinstatable).toHaveBeenCalledWith(
      expect.objectContaining({ limit: 10 }),
    );
  });

  it('only considers records whose retry time has passed', async () => {
    const { service, repository } = buildService();
    vi.mocked(repository.findReinstatable).mockResolvedValue([]);

    await service.reinstate({});

    const [options] = vi.mocked(repository.findReinstatable).mock.calls[0];
    expect(options.nextRetryAtBefore).toBeInstanceOf(Date);
  });

  it('keeps processing in order and excludes unsuccessful claims', async () => {
    const { service, repository, claims } = buildService();
    vi.mocked(repository.findById)
      .mockResolvedValueOnce(createReinstatementRecord({ id: 'bad' }))
      .mockResolvedValueOnce(createReinstatementRecord({ id: 'good' }));
    claims.reinstate.mockResolvedValueOnce(false).mockResolvedValueOnce(true);

    await expect(service.reinstate({ ids: ['bad', 'good'] })).resolves.toEqual({
      restored: 1,
      ids: ['good'],
    });

    expect(claims.reinstate).toHaveBeenCalledTimes(2);
    expect(claims.reinstate.mock.calls[0][0].id).toBe('bad');
    expect(claims.reinstate.mock.calls[1][0].id).toBe('good');
  });
});
