import { Test, TestingModule } from '@nestjs/testing';
import { CoreLoggerService } from '@triplef/core-logger';
import { OllamaApiService } from '@triplef/ollama-api';
import { vi } from 'vitest';

import { ModelWarmupService } from '../../ollama/services/model-warmup.service.js';
import { SharpService } from '../../sharp/services/sharp.service.js';
import { NumCtxConfigService } from '../configs/numctx-config.service.js';
import { DocumentConversionService } from '../services/documents/document-conversion.service.js';
import { HarnessQueueService } from '../services/queue/harness-queue.service.js';

import { HarnessController } from './harness.controller.js';

describe('HarnessController', () => {
  let controller: HarnessController;
  let queueService: HarnessQueueService;
  let logger: CoreLoggerService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HarnessController],
      providers: [
        {
          provide: CoreLoggerService,
          useValue: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
        },
        {
          provide: HarnessQueueService,
          useValue: {
            toFilePayloads: vi.fn().mockResolvedValue([]),
            emit: vi.fn().mockResolvedValue({ id: 'job-1' }),
            cancel: vi.fn().mockResolvedValue(true),
          },
        },
        {
          provide: DocumentConversionService,
          useValue: {
            convertAndPersist: vi.fn().mockResolvedValue(null),
            indexManifest: vi.fn(),
          },
        },
        {
          provide: OllamaApiService,
          useValue: {
            getModels: vi.fn().mockResolvedValue({ models: [] }),
          },
        },
        {
          provide: ModelWarmupService,
          useValue: {
            warm: vi.fn(),
          },
        },
        {
          provide: NumCtxConfigService,
          useValue: { config: { options: [1024, 2048] } },
        },
        {
          provide: SharpService,
          useValue: {
            buildOptions: vi.fn().mockReturnValue(undefined),
          },
        },
      ],
    }).compile();

    controller = module.get<HarnessController>(HarnessController);
    queueService = module.get<HarnessQueueService>(HarnessQueueService);
    logger = module.get<CoreLoggerService>(CoreLoggerService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('queues a harness job', async () => {
    await controller.harnessStream(
      'model',
      {
        requestId: 'req-1',
        stream: false,
        event: 'harness',
        think: 'medium',
        pproc_enabled: false,
      } as any,
      {
        role: 'user',
        content: 'private question',
        extra: 'discard',
      } as any,
    );

    expect(queueService.toFilePayloads).toHaveBeenCalledWith([], undefined);
    expect(queueService.emit).toHaveBeenCalled();
    expect(
      vi.mocked(queueService.emit).mock.calls[0][0].filters.prompt,
    ).toEqual([{ role: 'user', content: 'private question' }]);
    expect(vi.mocked(logger.info).mock.calls[0][1]).toMatchObject({
      promptMessages: [{ role: 'user', contentLength: 16 }],
    });
    expect(
      JSON.stringify(vi.mocked(logger.info).mock.calls[0][1]),
    ).not.toContain('private question');
  });

  it('rejects submission when queueing fails', async () => {
    vi.mocked(queueService.emit).mockResolvedValueOnce(undefined);

    await expect(
      controller.harnessStream(
        'model',
        {
          requestId: 'req-1',
          stream: false,
          event: 'harness',
          think: false,
          pproc_enabled: false,
        } as any,
        undefined,
      ),
    ).rejects.toMatchObject({
      status: 503,
      message: 'Harness request could not be queued',
    });
  });

  it('keeps buffer and metadata positions aligned when dropping incomplete results', async () => {
    const firstMeta = { name: 'a.png', type: 'image/png', hash: 'a' };
    const secondMeta = { name: 'b.png', type: 'image/png', hash: 'b' };
    vi.mocked(queueService.toFilePayloads)
      .mockResolvedValueOnce([
        { buffer: Buffer.from('a'), meta: firstMeta },
        {
          buffer: undefined,
          meta: { name: 'drop.png', type: 'image/png', hash: 'drop' },
        },
      ] as any)
      .mockResolvedValueOnce([{ buffer: Buffer.from('b'), meta: secondMeta }]);

    await controller.harnessStream(
      'model',
      {
        requestId: 'req-1',
        stream: false,
        event: 'harness',
        think: false,
      } as any,
      undefined,
      [{}] as any,
      [{}] as any,
    );

    const payload = vi.mocked(queueService.emit).mock.calls[0][0];
    expect(payload.buffers).toEqual([Buffer.from('a'), Buffer.from('b')]);
    expect(payload.meta).toEqual([firstMeta, secondMeta]);
  });

  it('returns not modified for weak, listed, and wildcard catalog validators', async () => {
    const response = {
      header: vi.fn().mockReturnThis(),
      status: vi.fn().mockReturnThis(),
      send: vi.fn().mockReturnThis(),
    };

    await controller.getModels(undefined, response as any);
    const etag = response.header.mock.calls[0][1];

    for (const header of [`W/${etag}`, `"stale", ${etag}`, '*']) {
      response.status.mockClear();
      await controller.getModels(header, response as any);
      expect(response.status).toHaveBeenCalledWith(304);
    }
  });

  it('cancels a job', async () => {
    const result = await controller.cancelJob({ requestId: 'req-1' } as any);
    expect(result.success).toBe(true);
    expect(queueService.cancel).toHaveBeenCalledWith('req-1');
  });
});
