import type { CoreLoggerService } from '@triplef/core-logger';
import type { Job } from 'bullmq';
import { describe, expect, it, vi } from 'vitest';

import { RetainedJobRemovalService } from './retained-job-removal.service.js';

const createJob = () =>
  ({
    id: 'job-1',
    queueName: 'harness',
    remove: vi.fn().mockResolvedValue(undefined),
  }) as unknown as Job;

describe('RetainedJobRemovalService', () => {
  it('removes the retained BullMQ job', async () => {
    const job = createJob();
    const service = new RetainedJobRemovalService({} as CoreLoggerService);

    await service.remove(job);

    expect(job.remove).toHaveBeenCalledOnce();
  });

  it('contains and logs removal failures', async () => {
    const job = createJob();
    const error = new Error('backend unavailable');
    vi.mocked(job.remove).mockRejectedValue(error);
    const logger = { error: vi.fn() };
    const service = new RetainedJobRemovalService(
      logger as unknown as CoreLoggerService,
    );

    await expect(service.remove(job)).resolves.toBeUndefined();

    expect(logger.error).toHaveBeenCalledWith('RetainedJobRemovalService', {
      msg: 'Failed to remove dead job from BullMQ',
      err: error,
      queueName: 'harness',
      jobId: 'job-1',
    });
  });
});
