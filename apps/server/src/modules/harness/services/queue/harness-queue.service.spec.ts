import { MultipartFile } from '@fastify/multipart';
import { getQueueToken } from '@nestjs/bullmq';
import { Test, TestingModule } from '@nestjs/testing';
import { CoreLoggerService } from '@triplef/core-logger';
import { vi } from 'vitest';

import { ObjectStorageService } from '../../../object-storage/services/object-storage.service.js';
import { HARNESS_QUEUE } from '../../../queue/constants/queue.constants.js';

import { HarnessCancellationService } from './harness-cancellation.service.js';
import { HarnessQueueService } from './harness-queue.service.js';

vi.mock('../../helpers/media/build-image-fingerprint.helper.js', () => ({
  buildImageFingerprint: vi.fn().mockResolvedValue('fingerprint'),
}));

describe('HarnessQueueService', () => {
  let service: HarnessQueueService;
  let queue: any;
  let objectStorage: ObjectStorageService;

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
      ],
    }).compile();

    service = module.get<HarnessQueueService>(HarnessQueueService);
    queue = module.get(getQueueToken(HARNESS_QUEUE));
    objectStorage = module.get<ObjectStorageService>(ObjectStorageService);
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

  it('removes a waiting job and cleans up object storage on cancel', async () => {
    const mockJob = { name: 'req-1', remove: vi.fn() };
    queue.getJobs.mockResolvedValue([mockJob]);

    const result = await service.cancel('req-1');

    expect(mockJob.remove).toHaveBeenCalled();
    expect(objectStorage.deleteBuffers).toHaveBeenCalledWith('req-1');
    expect(result).toBe(true);
  });
});
