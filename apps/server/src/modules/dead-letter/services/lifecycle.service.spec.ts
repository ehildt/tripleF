import { Test, TestingModule } from '@nestjs/testing';
import { CoreLoggerService } from '@triplef/core-logger';
import { Job } from 'bullmq';
import { vi } from 'vitest';

import { QueueConfigService } from '../../queue/configs/queue-config.service.js';

import { DlqEventsService } from './dlq-events.service.js';
import { LifecycleService } from './lifecycle.service.js';
import { DeadLetterRepository } from './repository.service.js';

describe('LifecycleService', () => {
  let service: LifecycleService;
  let dlqRepository: DeadLetterRepository;
  let broadcastEntryUpserted: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    broadcastEntryUpserted = vi.fn();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        {
          provide: CoreLoggerService,
          useValue: { info: vi.fn(), error: vi.fn() },
        },
        LifecycleService,
        {
          provide: DeadLetterRepository,
          useValue: {
            findByQueueJob: vi.fn(),
            findById: vi.fn(),
            update: vi.fn(),
            upsertByQueueJob: vi.fn(),
          },
        },
        {
          provide: QueueConfigService,
          useValue: {
            config: {
              defaultJobOptions: { attempts: 3 },
              failedJobRetryDelayMs: 1000,
            },
          },
        },
        {
          provide: DlqEventsService,
          useValue: { broadcastEntryUpserted },
        },
      ],
    }).compile();

    service = module.get<LifecycleService>(LifecycleService);
    dlqRepository = module.get<DeadLetterRepository>(DeadLetterRepository);
  });

  function createJob(overrides: Partial<Job> = {}): Job {
    return {
      name: 'req-1',
      queueName: 'harness',
      id: 'job-1',
      attemptsMade: 3,
      data: { meta: [], filters: {} },
      remove: vi.fn().mockResolvedValue(undefined),
      ...overrides,
    } as Job;
  }

  describe('onJobCompleted', () => {
    it('clears the DLQ entry when one exists', async () => {
      vi.mocked(dlqRepository.findByQueueJob).mockResolvedValue({
        id: 'record-1',
      } as never);
      vi.mocked(dlqRepository.update).mockResolvedValue({
        id: 'record-1',
        status: 'Cleared',
      } as never);

      await service.onJobCompleted(createJob());

      expect(dlqRepository.findByQueueJob).toHaveBeenCalledWith(
        'harness',
        'job-1',
      );
      expect(dlqRepository.update).toHaveBeenCalledWith('record-1', {
        status: 'Cleared',
        failedReason: null,
      });
      expect(broadcastEntryUpserted).toHaveBeenCalledWith({
        id: 'record-1',
        status: 'Cleared',
      });
    });

    it('does nothing when no DLQ entry exists', async () => {
      vi.mocked(dlqRepository.findByQueueJob).mockResolvedValue(null);

      await service.onJobCompleted(createJob());

      expect(dlqRepository.update).not.toHaveBeenCalled();
      expect(broadcastEntryUpserted).not.toHaveBeenCalled();
    });
  });

  describe('onJobFailed/handleFailed', () => {
    it('is currently a no-op', async () => {
      await expect(service.onJobFailed()).resolves.toBeUndefined();
    });

    it('records the final failure by (queueName, jobId) and removes the job', async () => {
      const now = Date.now();
      const job = createJob();
      vi.mocked(dlqRepository.upsertByQueueJob).mockResolvedValue({
        id: 'record-1',
      } as never);
      await expect(service.handleFailed(job, 'boom')).resolves.toBe(true);

      expect(dlqRepository.upsertByQueueJob).toHaveBeenCalledWith(
        { queueName: 'harness', jobId: 'job-1', jobName: 'req-1' },
        expect.objectContaining({
          queueName: 'harness',
          jobId: 'job-1',
          jobName: 'req-1',
          status: 'Failed',
          failedReason: 'boom',
          attemptsMade: 3,
          nextRetryAt: expect.any(Date),
          payload: { meta: [], filters: {} },
        }),
      );
      expect(job.remove).toHaveBeenCalled();
      expect(broadcastEntryUpserted).toHaveBeenCalledWith({ id: 'record-1' });

      const [, data] = vi.mocked(dlqRepository.upsertByQueueJob).mock.calls[0];
      const nextRetryAt = data.nextRetryAt as Date;
      expect(nextRetryAt.getTime()).toBeGreaterThanOrEqual(now + 1000);
      expect(nextRetryAt.getTime()).toBeLessThan(now + 2000);
    });

    it('finalizes durable state before recording and removing an exhausted job', async () => {
      const job = createJob();
      const order: string[] = [];
      vi.mocked(dlqRepository.upsertByQueueJob).mockImplementation(async () => {
        order.push('dlq');
        return { id: 'record-1' } as never;
      });
      vi.mocked(job.remove).mockImplementation(async () => {
        order.push('remove');
      });

      await service.handleFailed(job, 'boom', async () => {
        order.push('durable');
      });

      expect(order).toEqual(['durable', 'dlq', 'remove']);
    });

    it('keeps the job and skips DLQ writes when durable finalization fails', async () => {
      const job = createJob();
      const error = new Error('durable write failed');

      await expect(
        service.handleFailed(job, 'boom', async () => {
          throw error;
        }),
      ).rejects.toBe(error);
      expect(dlqRepository.upsertByQueueJob).not.toHaveBeenCalled();
      expect(job.remove).not.toHaveBeenCalled();
    });

    it('skips recording and durable finalization while retry attempts remain', async () => {
      const job = createJob({ attemptsMade: 1 });
      const onFinalFailure = vi.fn();
      await expect(
        service.handleFailed(job, 'boom', onFinalFailure),
      ).resolves.toBe(false);

      expect(onFinalFailure).not.toHaveBeenCalled();

      expect(dlqRepository.upsertByQueueJob).not.toHaveBeenCalled();
      expect(job.remove).not.toHaveBeenCalled();
      expect(broadcastEntryUpserted).not.toHaveBeenCalled();
    });

    it('works for any queue (vectorize job)', async () => {
      const job = createJob({
        name: 'vectorize',
        queueName: 'vectorize',
        id: 'vjob-9',
        data: {
          userId: 'sess-1',
          sessionId: 'sess-1',
          requestId: 'req-42',
          tier: 'episodic',
          role: 'user',
          text: 'Hello',
        },
      });
      vi.mocked(dlqRepository.upsertByQueueJob).mockResolvedValue({
        id: 'record-1',
      } as never);
      await service.handleFailed(job, 'embed 404');

      expect(dlqRepository.upsertByQueueJob).toHaveBeenCalledWith(
        { queueName: 'vectorize', jobId: 'vjob-9', jobName: 'vectorize' },
        expect.objectContaining({
          queueName: 'vectorize',
          jobId: 'vjob-9',
          jobName: 'vectorize',
          status: 'Failed',
          nextRetryAt: expect.any(Date),
          payload: expect.objectContaining({ requestId: 'req-42' }),
        }),
      );
      expect(broadcastEntryUpserted).toHaveBeenCalledWith({ id: 'record-1' });
    });
  });

  describe('recordPermanentFailure', () => {
    it('records regardless of remaining attempts', async () => {
      const job = createJob({ attemptsMade: 1 });
      vi.mocked(dlqRepository.upsertByQueueJob).mockResolvedValue({
        id: 'record-1',
      } as never);
      await service.recordPermanentFailure(job, 'model not found');

      expect(dlqRepository.upsertByQueueJob).toHaveBeenCalledWith(
        { queueName: 'harness', jobId: 'job-1', jobName: 'req-1' },
        expect.objectContaining({
          status: 'Failed',
          failedReason: 'model not found',
        }),
      );
      expect(broadcastEntryUpserted).toHaveBeenCalledWith({ id: 'record-1' });
    });
  });
});
