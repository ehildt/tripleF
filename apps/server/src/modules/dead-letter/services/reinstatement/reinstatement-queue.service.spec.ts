import type { Queue } from 'bullmq';
import { describe, expect, it, vi } from 'vitest';

import type { DeadLetterRepository } from '../dead-letter.repository.js';

import { createReinstatementRecord } from './test-fixtures/create-reinstatement-record.fixture.js';
import type { ReinstatementRepository } from './reinstatement.repository.js';
import { ReinstatementQueueService } from './reinstatement-queue.service.js';

const buildService = () => {
  const harnessQueue = {
    add: vi.fn(),
    getJob: vi.fn(),
  } as unknown as Queue;
  const repository = {
    findById: vi.fn(),
    markReinstatementQueued: vi.fn().mockResolvedValue(true),
  };
  const service = new ReinstatementQueueService(
    { info: vi.fn(), warn: vi.fn(), error: vi.fn() } as never,
    harnessQueue,
    {} as Queue,
    repository as unknown as DeadLetterRepository,
    repository as unknown as ReinstatementRepository,
  );
  return { service, harnessQueue, repository };
};

describe('ReinstatementQueueService', () => {
  it('removes a late insertion after cancellation settles its claim', async () => {
    const { service, harnessQueue, repository } = buildService();
    vi.mocked(repository.markReinstatementQueued).mockResolvedValue(false);
    vi.mocked(repository.findById).mockResolvedValue(
      createReinstatementRecord({ status: 'Cleared', jobId: 'claimed-job' }),
    );
    const inserted = {
      getState: vi.fn().mockResolvedValue('waiting'),
      remove: vi.fn().mockResolvedValue(undefined),
    };
    vi.mocked(harnessQueue.getJob).mockResolvedValue(inserted as never);

    await service.settleAcceptance(
      createReinstatementRecord({ status: 'Active', jobId: 'claimed-job' }),
      'claimed-job',
      'recovery-token',
    );

    expect(inserted.remove).toHaveBeenCalledOnce();
  });

  it('removes an old insertion when Active belongs to a newer job ID', async () => {
    const { service, harnessQueue, repository } = buildService();
    vi.mocked(repository.markReinstatementQueued).mockResolvedValue(false);
    vi.mocked(repository.findById).mockResolvedValue(
      createReinstatementRecord({ status: 'Active', jobId: 'newer-job' }),
    );
    const inserted = {
      getState: vi.fn().mockResolvedValue('waiting'),
      remove: vi.fn().mockResolvedValue(undefined),
    };
    vi.mocked(harnessQueue.getJob).mockResolvedValue(inserted as never);

    await service.settleAcceptance(
      createReinstatementRecord({ status: 'Active', jobId: 'claimed-job' }),
      'claimed-job',
      'recovery-token',
    );

    expect(inserted.remove).toHaveBeenCalledOnce();
  });
});
