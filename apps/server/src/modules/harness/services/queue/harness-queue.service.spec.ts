import { MultipartFile } from '@fastify/multipart';
import { getQueueToken } from '@nestjs/bullmq';
import { Test, TestingModule } from '@nestjs/testing';
import { CoreLoggerService } from '@triplef/core-logger';
import { vi } from 'vitest';

import { ObjectStorageService } from '../../../object-storage/services/object-storage.service.js';
import { HARNESS_QUEUE } from '../../../queue/constants/queue.constants.js';
import { RunCancellationRepository } from '../runs/cancellation/run-cancellation.repository.js';
import { RunLifecycleRepository } from '../runs/lifecycle/run-lifecycle.repository.js';

import { HarnessCancellationService } from './harness-cancellation.service.js';
import { HarnessCancellationRelayService } from './harness-cancellation-relay.service.js';
import { HarnessQueueService } from './harness-queue.service.js';

vi.mock('../../helpers/media/build-image-fingerprint.helper.js', () => ({
  buildImageFingerprint: vi.fn().mockResolvedValue('fingerprint'),
}));

describe('HarnessQueueService', () => {
  let service: HarnessQueueService;
  let queue: any;
  let objectStorage: ObjectStorageService;
  let cancellationRelay: HarnessCancellationRelayService;
  let runCancellation: RunCancellationRepository;
  let runs: RunLifecycleRepository;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        {
          provide: CoreLoggerService,
          useValue: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
        },
        HarnessQueueService,
        {
          provide: getQueueToken(HARNESS_QUEUE),
          useValue: {
            add: vi.fn(),
            getJobs: vi.fn().mockResolvedValue([]),
          },
        },
        {
          provide: ObjectStorageService,
          useValue: {
            uploadBuffers: vi.fn(),
            deleteBuffers: vi.fn(),
          },
        },
        {
          provide: HarnessCancellationService,
          useValue: {
            cancel: vi.fn().mockReturnValue(false),
          },
        },
        {
          provide: HarnessCancellationRelayService,
          useValue: { cancel: vi.fn().mockResolvedValue(undefined) },
        },
        {
          provide: RunCancellationRepository,
          useValue: {
            request: vi.fn().mockResolvedValue(false),
            finalizeTerminal: vi.fn().mockResolvedValue(true),
            findRequested: vi.fn().mockResolvedValue([]),
          },
        },
        {
          provide: RunLifecycleRepository,
          useValue: { findRun: vi.fn().mockResolvedValue(null) },
        },
      ],
    }).compile();

    service = module.get<HarnessQueueService>(HarnessQueueService);
    queue = module.get(getQueueToken(HARNESS_QUEUE));
    objectStorage = module.get<ObjectStorageService>(ObjectStorageService);
    cancellationRelay = module.get(HarnessCancellationRelayService);
    runCancellation = module.get(RunCancellationRepository);
    runs = module.get(RunLifecycleRepository);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('converts multipart files to file payloads', async () => {
    const file = {
      filename: 'test.png',
      mimetype: 'image/png',
      toBuffer: vi.fn().mockResolvedValue(Buffer.from('img')),
    } as unknown as MultipartFile;

    const result = await service.toFilePayloads([file]);

    expect(result).toHaveLength(1);
    expect(result[0].meta.name).toBe('test.png');
    expect(result[0].meta.type).toBe('image/png');
    expect(result[0].meta.hash).toBeDefined();
  });

  it('uploads buffers with metadata and adds a job on emit', async () => {
    queue.add.mockResolvedValue({ id: 1 });

    const req = {
      buffers: [Buffer.from('img')],
      meta: [{ name: 'test.png', type: 'image/png', hash: 'abc' }],
      filters: { requestId: 'req-1', sessionId: 'sess-1' },
    } as any;

    const job = await service.emit(req);

    expect(objectStorage.uploadBuffers).toHaveBeenCalledWith(
      'sess-1',
      undefined,
      'req-1',
      [Buffer.from('img')],
      [{ name: 'test.png', type: 'image/png', hash: 'abc' }],
    );
    expect(queue.add).toHaveBeenCalledWith('req-1', {
      kind: 'parent-request',
      requestId: 'req-1',
      meta: req.meta,
      filters: req.filters,
    });
    expect(job).toEqual({ id: 1 });
  });

  it('rejects non-serializable payloads before storage or queue side effects', async () => {
    const req = {
      buffers: [],
      meta: [],
      filters: {
        requestId: 'req-1',
        runtimeValue: new Map([['key', 'value']]),
      },
    } as any;

    await expect(service.emit(req)).rejects.toThrow();
    expect(objectStorage.uploadBuffers).not.toHaveBeenCalled();
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('rolls back object-storage upload when queue add fails', async () => {
    queue.add.mockRejectedValue(new Error('queue down'));

    const req = {
      buffers: [Buffer.from('img')],
      meta: [],
      filters: { requestId: 'req-1' },
    } as any;

    const job = await service.emit(req);

    expect(objectStorage.deleteBuffers).toHaveBeenCalledWith('req-1');
    expect(job).toBeUndefined();
  });

  it('propagates cancellation backend failures', async () => {
    const error = new Error('queue unavailable');
    queue.getJobs.mockRejectedValue(error);

    await expect(service.cancel('req-1')).rejects.toBe(error);
  });

  it('retires and requeues an existing failed root for cancellation finalization', async () => {
    const parentPayload = {
      kind: 'parent-request' as const,
      requestId: 'req-1',
      meta: [],
      filters: {},
    };
    vi.mocked(runCancellation.request).mockResolvedValue(true);
    vi.mocked(runs.findRun).mockResolvedValue({
      requestId: 'req-1',
      rootJobId: 'root-1',
      status: 'running',
      cancelRequestedAt: new Date(),
      parentPayload,
    } as never);
    const failedParent = {
      id: 'root-1',
      name: 'req-1',
      data: parentPayload,
      getState: vi.fn().mockResolvedValue('failed'),
      remove: vi.fn().mockResolvedValue(undefined),
    };
    queue.getJobs.mockResolvedValue([failedParent]);

    await expect(service.cancel('req-1')).resolves.toBe(true);

    expect(failedParent.remove).not.toHaveBeenCalled();
    expect(queue.add).not.toHaveBeenCalled();
    expect(queue.getJobs).toHaveBeenCalledWith(
      expect.arrayContaining(['failed']),
      0,
      -1,
    );

    queue.getJobs.mockResolvedValueOnce([]);
    await expect(service.cancel('req-1')).resolves.toBe(true);
    expect(queue.add).toHaveBeenCalledWith('req-1', parentPayload, {
      jobId: 'root-1',
    });
  });

  it('rejects cancellation of an already-failed durable run', async () => {
    vi.mocked(runs.findRun).mockResolvedValue({
      requestId: 'req-1',
      rootJobId: 'missing-root',
      status: 'failed',
      cancelRequestedAt: null,
    } as never);

    await expect(service.cancel('req-1')).resolves.toBe(false);
    expect(cancellationRelay.cancel).not.toHaveBeenCalled();
    expect(queue.getJobs).not.toHaveBeenCalled();
    expect(queue.add).not.toHaveBeenCalled();
    expect(objectStorage.deleteBuffers).not.toHaveBeenCalled();
  });

  it('cancels detached reactive work for a completed parent without requeueing it', async () => {
    vi.mocked(runCancellation.request).mockResolvedValue(true);
    vi.mocked(runs.findRun).mockResolvedValue({
      requestId: 'req-1',
      rootJobId: 'root-1',
      status: 'completed',
      cancelRequestedAt: new Date(),
      parentPayload: {
        kind: 'parent-request',
        requestId: 'req-1',
        meta: [],
        filters: {},
      },
    } as never);
    const reactive = {
      id: 'reactive-1',
      name: 'domain-unit',
      data: {
        kind: 'domain-unit',
        requestId: 'req-1',
        rootJobId: 'root-1',
        unitId: 'research-1',
        attempt: 1,
      },
      getState: vi.fn().mockResolvedValue('waiting'),
      remove: vi.fn().mockResolvedValue(undefined),
    };
    queue.getJobs.mockResolvedValue([reactive]);

    await expect(service.cancel('req-1')).resolves.toBe(true);

    expect(reactive.remove).toHaveBeenCalledOnce();
    expect(queue.add).not.toHaveBeenCalled();
    expect(runCancellation.finalizeTerminal).toHaveBeenCalledWith(
      'req-1',
      false,
    );
    expect(objectStorage.deleteBuffers).toHaveBeenCalledWith('req-1');
  });

  it('cancels a queued Active replacement while its previous run is failed', async () => {
    const parentPayload = {
      kind: 'parent-request' as const,
      requestId: 'req-1',
      meta: [],
      filters: {},
    };
    vi.mocked(runCancellation.request).mockResolvedValue(true);
    vi.mocked(runs.findRun).mockResolvedValue({
      requestId: 'req-1',
      rootJobId: 'old-root',
      status: 'failed',
      cancelRequestedAt: new Date(),
      parentPayload,
    } as never);
    const replacement = {
      id: 'replacement-root',
      name: 'req-1',
      data: parentPayload,
      getState: vi.fn().mockResolvedValue('waiting'),
      remove: vi.fn().mockResolvedValue(undefined),
    };
    queue.getJobs.mockResolvedValue([replacement]);

    await expect(service.cancel('req-1')).resolves.toBe(true);

    expect(replacement.remove).toHaveBeenCalledWith({ removeChildren: true });
    expect(queue.add).not.toHaveBeenCalled();
    expect(runCancellation.finalizeTerminal).toHaveBeenCalledWith(
      'req-1',
      true,
    );
    expect(objectStorage.deleteBuffers).toHaveBeenCalledWith('req-1');
  });

  it('does not release buffers when terminal cancellation loses to a running replacement', async () => {
    vi.mocked(runCancellation.request).mockResolvedValue(true);
    vi.mocked(runCancellation.finalizeTerminal).mockResolvedValue(false);
    vi.mocked(runs.findRun).mockResolvedValue({
      requestId: 'req-1',
      rootJobId: 'old-root',
      status: 'failed',
      cancelRequestedAt: new Date(),
      parentPayload: {
        kind: 'parent-request',
        requestId: 'req-1',
        meta: [],
        filters: {},
      },
    } as never);

    await expect(service.cancel('req-1')).resolves.toBe(true);

    expect(runCancellation.finalizeTerminal).toHaveBeenCalledWith(
      'req-1',
      true,
    );
    expect(objectStorage.deleteBuffers).not.toHaveBeenCalled();
  });

  it('cleans buffers when lifecycle already removed the cancelled parent', async () => {
    vi.mocked(runs.findRun).mockResolvedValue({
      requestId: 'req-1',
      rootJobId: 'root-1',
      status: 'cancelled',
      cancelRequestedAt: new Date(),
    } as never);

    await service.cancel('req-1');

    expect(objectStorage.deleteBuffers).toHaveBeenCalledWith('req-1');
  });

  it('reconciles a failed root after its active attached child settles', async () => {
    const parentPayload = {
      kind: 'parent-request' as const,
      requestId: 'req-1',
      meta: [],
      filters: {},
    };
    vi.mocked(runCancellation.request).mockResolvedValue(true);
    vi.mocked(runs.findRun).mockResolvedValue({
      requestId: 'req-1',
      rootJobId: 'root-1',
      status: 'running',
      cancelRequestedAt: new Date(),
      parentPayload,
    } as never);
    const parent = {
      id: 'root-1',
      name: 'req-1',
      data: parentPayload,
      getState: vi.fn().mockResolvedValue('failed'),
      remove: vi
        .fn()
        .mockRejectedValueOnce(
          new Error('Job child-1 is locked by another worker'),
        )
        .mockResolvedValueOnce(undefined),
    };
    const child = {
      id: 'child-1',
      name: 'domain-unit',
      data: {
        kind: 'domain-unit',
        requestId: 'req-1',
        rootJobId: 'root-1',
        unitId: 'research-1',
        attempt: 1,
      },
      parent: { id: 'root-1' },
      getState: vi.fn().mockResolvedValue('active'),
      remove: vi.fn(),
    };
    queue.getJobs.mockResolvedValueOnce([parent, child]);

    await expect(service.cancel('req-1')).resolves.toBe(true);
    expect(queue.add).not.toHaveBeenCalled();
    expect(child.remove).not.toHaveBeenCalled();

    queue.getJobs.mockResolvedValueOnce([]);
    await expect(service.cancel('req-1')).resolves.toBe(true);
    expect(queue.add).toHaveBeenCalledWith('req-1', parentPayload, {
      jobId: 'root-1',
    });
  });

  it('signals active parents and children without removing locked work', async () => {
    const parentPayload = {
      kind: 'parent-request' as const,
      requestId: 'req-1',
      meta: [],
      filters: {},
    };
    vi.mocked(runCancellation.request).mockResolvedValue(true);
    vi.mocked(runs.findRun).mockResolvedValue({
      requestId: 'req-1',
      rootJobId: 'root-1',
      status: 'running',
      cancelRequestedAt: new Date(),
      parentPayload,
    } as never);
    const parent = {
      id: 'root-1',
      name: 'req-1',
      data: parentPayload,
      getState: vi.fn().mockResolvedValue('active'),
      remove: vi.fn(),
    };
    const child = {
      id: 'child-1',
      name: 'domain-unit',
      data: {
        kind: 'domain-unit',
        requestId: 'req-1',
        rootJobId: 'root-1',
        unitId: 'research-1',
        attempt: 1,
      },
      parent: { id: 'root-1' },
      getState: vi.fn().mockResolvedValue('active'),
      remove: vi.fn(),
    };
    queue.getJobs.mockResolvedValue([parent, child]);

    await expect(service.cancel('req-1')).resolves.toBe(true);

    expect(cancellationRelay.cancel).toHaveBeenCalledWith({
      jobId: 'root-1',
      reason: 'user-cancelled',
    });
    expect(cancellationRelay.cancel).toHaveBeenCalledWith({
      jobId: 'child-1',
      reason: 'user-cancelled',
    });
    expect(parent.remove).not.toHaveBeenCalled();
    expect(child.remove).not.toHaveBeenCalled();
  });

  it('removes unprocessed children and requeues only the parent cancellation path', async () => {
    const parentPayload = {
      kind: 'parent-request' as const,
      requestId: 'req-1',
      meta: [],
      filters: {},
    };
    vi.mocked(runCancellation.request).mockResolvedValue(true);
    vi.mocked(runs.findRun).mockResolvedValue({
      requestId: 'req-1',
      rootJobId: 'root-1',
      status: 'running',
      cancelRequestedAt: new Date(),
      parentPayload,
    } as never);
    const parent = {
      id: 'root-1',
      name: 'req-1',
      data: parentPayload,
      getState: vi.fn().mockResolvedValue('waiting-children'),
      remove: vi.fn().mockResolvedValue(undefined),
    };
    const child = {
      id: 'child-1',
      name: 'domain-unit',
      data: {
        kind: 'domain-unit',
        requestId: 'req-1',
        rootJobId: 'root-1',
        unitId: 'research-1',
        attempt: 1,
      },
      parent: { id: 'root-1' },
      getState: vi.fn().mockResolvedValue('waiting'),
      remove: vi.fn().mockResolvedValue(undefined),
    };
    queue.getJobs.mockResolvedValue([parent, child]);

    await expect(service.cancel('req-1')).resolves.toBe(true);

    expect(child.remove).not.toHaveBeenCalled();
    expect(parent.remove).toHaveBeenCalledWith({ removeChildren: true });
    expect(queue.add).toHaveBeenCalledWith('req-1', parentPayload, {
      jobId: 'root-1',
    });
    expect(objectStorage.deleteBuffers).not.toHaveBeenCalled();
  });

  it('reconciles a settled child only when its durable marker exists', async () => {
    const cancel = vi.spyOn(service, 'cancel').mockResolvedValue(true);
    vi.mocked(runs.findRun).mockResolvedValueOnce({
      requestId: 'req-1',
      cancelRequestedAt: new Date(),
    } as never);

    await service.recoverRequestCancellation('req-1');
    expect(cancel).toHaveBeenCalledWith('req-1');

    vi.mocked(runs.findRun).mockResolvedValueOnce({
      requestId: 'req-1',
      cancelRequestedAt: null,
    } as never);
    await service.recoverRequestCancellation('req-1');
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it('releases buffers after a requeued parent reaches cancelled', async () => {
    vi.mocked(runs.findRun).mockResolvedValue({
      requestId: 'req-1',
      status: 'cancelled',
    } as never);

    await service.recoverRequestCancellation('req-1');

    expect(objectStorage.deleteBuffers).toHaveBeenCalledWith('req-1');
  });

  it('reconciles each durable cancellation request sequentially', async () => {
    vi.mocked(runCancellation.findRequested).mockResolvedValue([
      { requestId: 'req-1' },
      { requestId: 'req-2' },
    ] as never);
    const cancel = vi.spyOn(service, 'cancel').mockResolvedValue(true);

    await service.recoverCancellation();

    expect(cancel).toHaveBeenNthCalledWith(1, 'req-1');
    expect(cancel).toHaveBeenNthCalledWith(2, 'req-2');
  });

  it('continues cursor recovery after an individual cancellation failure', async () => {
    vi.mocked(runCancellation.findRequested).mockResolvedValue([
      { requestId: 'req-1' },
      { requestId: 'req-2' },
    ] as never);
    const cancel = vi
      .spyOn(service, 'cancel')
      .mockRejectedValueOnce(new Error('backend unavailable'))
      .mockResolvedValueOnce(true);

    await service.recoverCancellation();

    expect(cancel).toHaveBeenNthCalledWith(1, 'req-1');
    expect(cancel).toHaveBeenNthCalledWith(2, 'req-2');
  });

  it('drains cancellation recovery beyond the first cursor page', async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      requestId: `req-${String(index).padStart(3, '0')}`,
    }));
    vi.mocked(runCancellation.findRequested)
      .mockResolvedValueOnce(firstPage as never)
      .mockResolvedValueOnce([]);
    const cancel = vi.spyOn(service, 'cancel').mockResolvedValue(true);

    await service.recoverCancellation();

    expect(cancel).toHaveBeenCalledTimes(100);
    expect(runCancellation.findRequested).toHaveBeenNthCalledWith(1, undefined);
    expect(runCancellation.findRequested).toHaveBeenNthCalledWith(2, 'req-099');
  });

  it('removes a waiting job and cleans up object storage on cancel', async () => {
    const mockJob = {
      id: 'job-1',
      name: 'req-1',
      data: {},
      getState: vi.fn().mockResolvedValue('waiting'),
      remove: vi.fn(),
    };
    queue.getJobs.mockResolvedValue([mockJob]);

    const result = await service.cancel('req-1');

    expect(mockJob.remove).toHaveBeenCalled();
    expect(objectStorage.deleteBuffers).toHaveBeenCalledWith('req-1');
    expect(result).toBe(true);
  });
});
