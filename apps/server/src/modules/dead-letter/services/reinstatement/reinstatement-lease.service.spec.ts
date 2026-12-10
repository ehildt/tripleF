import { describe, expect, it, vi } from 'vitest';

import { createReinstatementRecord } from './test-fixtures/create-reinstatement-record.fixture.js';
import { ReinstatedJobRecoveryService } from './reinstated-job-recovery.service.js';
import type { ReinstatementRepository } from './reinstatement.repository.js';
import { ReinstatementLeaseService } from './reinstatement-lease.service.js';
import type { ReinstatementQueueService } from './reinstatement-queue.service.js';

const buildService = () => {
  const repository = {
    findExpiredClaims: vi.fn().mockResolvedValue([]),
    renewExpiredClaim: vi.fn().mockResolvedValue(true),
  } as unknown as ReinstatementRepository;
  const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  const queues = {
    hasQueue: vi.fn().mockReturnValue(true),
    findJob: vi.fn().mockResolvedValue(undefined),
    markQueued: vi.fn().mockResolvedValue(true),
  };
  const recovery = {
    recoverMissing: vi.fn().mockResolvedValue(undefined),
    recoverCompleted: vi.fn().mockResolvedValue(undefined),
    recoverFailed: vi.fn().mockResolvedValue(undefined),
  };
  const service = new ReinstatementLeaseService(
    logger as never,
    repository,
    queues as unknown as ReinstatementQueueService,
    recovery as unknown as ReinstatedJobRecoveryService,
  );
  return { service, queues, recovery, repository, logger };
};

describe('ReinstatementLeaseService', () => {
  it('renews an expired claim and routes its missing job on bootstrap', async () => {
    const { service, repository, queues, recovery } = buildService();
    const record = createReinstatementRecord({
      status: 'Active',
      jobId: 'claimed-job',
    });
    vi.mocked(repository.findExpiredClaims).mockResolvedValue([record]);

    await service.onApplicationBootstrap();

    expect(repository.findExpiredClaims).toHaveBeenCalledWith(expect.any(Date));
    expect(repository.renewExpiredClaim).toHaveBeenCalledWith(
      record,
      expect.any(String),
      expect.any(Date),
    );
    expect(queues.findJob).toHaveBeenCalledWith(record, 'claimed-job');
    const recoveryToken = vi.mocked(repository.renewExpiredClaim).mock
      .calls[0][1];
    expect(recovery.recoverMissing).toHaveBeenCalledWith(record, recoveryToken);
  });

  it('marks and routes a retained completed replacement', async () => {
    const { service, repository, queues, recovery } = buildService();
    const record = createReinstatementRecord({
      status: 'Active',
      jobId: 'claimed-job',
    });
    const completed = { getState: vi.fn().mockResolvedValue('completed') };
    vi.mocked(repository.findExpiredClaims).mockResolvedValue([record]);
    queues.findJob.mockResolvedValue(completed);

    await service.recoverExpiredClaims();

    expect(queues.markQueued).toHaveBeenCalledWith(
      'dlq-1',
      'claimed-job',
      expect.any(String),
    );
    expect(recovery.recoverCompleted).toHaveBeenCalledWith(
      record,
      completed,
      expect.any(String),
    );
  });

  it('routes a retained failed replacement after queue acceptance', async () => {
    const { service, repository, queues, recovery } = buildService();
    const record = createReinstatementRecord({
      status: 'Active',
      jobId: 'claimed-job',
    });
    const failed = { getState: vi.fn().mockResolvedValue('failed') } as never;
    vi.mocked(repository.findExpiredClaims).mockResolvedValue([record]);
    queues.findJob.mockResolvedValue(failed);

    await service.recoverExpiredClaims();

    expect(queues.markQueued).toHaveBeenCalledWith(
      'dlq-1',
      'claimed-job',
      expect.any(String),
    );
    expect(recovery.recoverFailed).toHaveBeenCalledWith(
      record,
      failed,
      expect.any(String),
    );
  });

  it('retains a nonterminal replacement for normal worker settlement', async () => {
    const { service, repository, queues, recovery } = buildService();
    vi.mocked(repository.findExpiredClaims).mockResolvedValue([
      createReinstatementRecord({ status: 'Active' }),
    ]);
    queues.findJob.mockResolvedValue({
      getState: vi.fn().mockResolvedValue('active'),
    });

    await service.recoverExpiredClaims();

    expect(queues.markQueued).toHaveBeenCalledOnce();
    expect(recovery.recoverCompleted).not.toHaveBeenCalled();
    expect(recovery.recoverFailed).not.toHaveBeenCalled();
    expect(recovery.recoverMissing).not.toHaveBeenCalled();
  });

  it('does not inspect a queue when lease renewal loses ownership', async () => {
    const { service, repository, queues, recovery } = buildService();
    vi.mocked(repository.findExpiredClaims).mockResolvedValue([
      createReinstatementRecord({ status: 'Active' }),
    ]);
    vi.mocked(repository.renewExpiredClaim).mockResolvedValue(false);

    await service.recoverExpiredClaims();

    expect(queues.findJob).not.toHaveBeenCalled();
    expect(recovery.recoverMissing).not.toHaveBeenCalled();
  });

  it('does not reconcile job state when acceptance marking loses ownership', async () => {
    const { service, repository, queues, recovery } = buildService();
    const existing = { getState: vi.fn() };
    vi.mocked(repository.findExpiredClaims).mockResolvedValue([
      createReinstatementRecord({ status: 'Active' }),
    ]);
    queues.findJob.mockResolvedValue(existing);
    queues.markQueued.mockResolvedValue(false);

    await service.recoverExpiredClaims();

    expect(existing.getState).not.toHaveBeenCalled();
    expect(recovery.recoverCompleted).not.toHaveBeenCalled();
    expect(recovery.recoverFailed).not.toHaveBeenCalled();
  });

  it('skips records whose queue is not registered', async () => {
    const { service, repository, queues } = buildService();
    vi.mocked(repository.findExpiredClaims).mockResolvedValue([
      createReinstatementRecord({ queueName: 'unknown' }),
    ]);
    queues.hasQueue.mockReturnValue(false);

    await service.recoverExpiredClaims();

    expect(repository.renewExpiredClaim).not.toHaveBeenCalled();
    expect(queues.findJob).not.toHaveBeenCalled();
  });

  it('contains an individual recovery failure', async () => {
    const { service, repository, recovery, logger } = buildService();
    vi.mocked(repository.findExpiredClaims).mockResolvedValue([
      createReinstatementRecord({ status: 'Active' }),
    ]);
    recovery.recoverMissing.mockRejectedValue(new Error('unowned root'));

    await expect(service.recoverExpiredClaims()).resolves.toBeUndefined();

    expect(logger.error).toHaveBeenCalledWith(
      'ReinstatementLeaseService',
      expect.objectContaining({ msg: 'Failed to recover reinstatement claim' }),
    );
  });

  it('contains claim-selection failures', async () => {
    const { service, repository, logger } = buildService();
    vi.mocked(repository.findExpiredClaims).mockRejectedValue(
      new Error('database unavailable'),
    );

    await expect(service.recoverExpiredClaims()).resolves.toBeUndefined();

    expect(logger.error).toHaveBeenCalledWith(
      'ReinstatementLeaseService',
      expect.objectContaining({
        msg: 'Failed to select reinstatement claims for recovery',
      }),
    );
  });
});
