import { Test, TestingModule } from '@nestjs/testing';
import { OllamaApiService } from '@triplef/ollama-api';
import { vi } from 'vitest';

import { ObjectStorageService } from '../../../../object-storage/services/object-storage.service.js';
import { buildImageFingerprint } from '../../../helpers/media/build-image-fingerprint.helper.js';

import { ImageContextService } from './image-context.service.js';

vi.mock('../../../helpers/media/build-image-fingerprint.helper.js', () => ({
  buildImageFingerprint: vi.fn().mockResolvedValue('computed-fingerprint'),
}));

describe('ImageContextService', () => {
  let service: ImageContextService;
  let objectStorage: ObjectStorageService;
  let ollamaApi: OllamaApiService;

  beforeEach(async () => {
    vi.mocked(buildImageFingerprint).mockClear();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ImageContextService,
        {
          provide: ObjectStorageService,
          useValue: { downloadBuffers: vi.fn() },
        },
        {
          provide: OllamaApiService,
          useValue: { supportsCapability: vi.fn().mockResolvedValue(true) },
        },
      ],
    }).compile();

    service = module.get<ImageContextService>(ImageContextService);
    objectStorage = module.get<ObjectStorageService>(ObjectStorageService);
    ollamaApi = module.get<OllamaApiService>(OllamaApiService);
  });

  it('returns empty image state without probing or downloading', async () => {
    const result = await service.resolve({
      sessionId: 'session-1',
      imageMeta: [],
      model: 'model',
      imageBehaviorEnabled: true,
    });

    expect(result).toEqual({
      buffers: [],
      processedMeta: [],
      visionExcluded: false,
    });
    expect(ollamaApi.supportsCapability).not.toHaveBeenCalled();
    expect(objectStorage.downloadBuffers).not.toHaveBeenCalled();
  });

  it('uses retained download metadata when computing missing fingerprints', async () => {
    const buffers = [Buffer.from('first'), Buffer.from('second')];
    const meta = [
      {
        name: 'first.png',
        type: 'image/png',
        hash: 'first',
        fingerprint: 'existing-fingerprint',
      },
      { name: 'second.png', type: 'image/png', hash: 'second' },
    ];
    const requestedMeta = [
      { name: 'dropped.png', type: 'image/png', hash: 'dropped' },
      ...meta,
    ];
    vi.mocked(objectStorage.downloadBuffers).mockResolvedValue({
      buffers,
      keptMeta: meta,
    });

    const result = await service.resolve({
      sessionId: 'session-1',
      conversationId: 'conversation-1',
      imageMeta: requestedMeta,
      model: 'vision-model',
      imageBehaviorEnabled: true,
    });

    expect(ollamaApi.supportsCapability).toHaveBeenCalledWith(
      'vision-model',
      'vision',
    );
    expect(objectStorage.downloadBuffers).toHaveBeenCalledWith(
      'session-1',
      'conversation-1',
      requestedMeta,
    );
    expect(buildImageFingerprint).toHaveBeenCalledTimes(1);
    expect(buildImageFingerprint).toHaveBeenCalledWith(buffers[1]);
    expect(result.buffers).toBe(buffers);
    expect(result.processedMeta.map((entry) => entry.hash)).toEqual([
      'first',
      'second',
    ]);
    expect(result.processedMeta.map((entry) => entry.fingerprint)).toEqual([
      'existing-fingerprint',
      'computed-fingerprint',
    ]);
    expect(result.processedMeta.map((entry) => entry.source)).toEqual([
      'local',
      'local',
    ]);
  });

  it('excludes unsupported images with a model-specific notice', async () => {
    vi.mocked(ollamaApi.supportsCapability).mockResolvedValue(false);
    const imageMeta = [
      { name: 'test.png', type: 'image/png', hash: 'image-hash' },
    ];

    const result = await service.resolve({
      imageMeta,
      model: 'text-model',
      imageBehaviorEnabled: true,
    });

    expect(result.visionExcluded).toBe(true);
    expect(result.processedMeta).toEqual([]);
    expect(result.buffers).toEqual([]);
    expect(result.notice).toContain('text-model');
    expect(result.notice).toContain('test.png');
    expect(objectStorage.downloadBuffers).not.toHaveBeenCalled();
  });

  it('uses the execution-disabled notice without probing the model', async () => {
    const result = await service.resolve({
      imageMeta: [{ name: 'test.png', type: 'image/png', hash: 'image-hash' }],
      model: 'vision-model',
      imageBehaviorEnabled: false,
    });

    expect(result.visionExcluded).toBe(true);
    expect(result.notice).toContain('temporarily unavailable');
    expect(ollamaApi.supportsCapability).not.toHaveBeenCalled();
    expect(objectStorage.downloadBuffers).not.toHaveBeenCalled();
  });

  it('retains metadata with a source default when fingerprinting fails', async () => {
    const buffer = Buffer.from('image');
    const meta = [{ name: 'test.png', type: 'image/png', hash: 'image-hash' }];
    vi.mocked(objectStorage.downloadBuffers).mockResolvedValue({
      buffers: [buffer],
      keptMeta: meta,
    });
    vi.mocked(buildImageFingerprint).mockRejectedValueOnce(
      new Error('invalid image'),
    );

    const result = await service.resolve({
      imageMeta: meta,
      model: 'vision-model',
      imageBehaviorEnabled: true,
    });

    expect(result.processedMeta).toEqual([{ ...meta[0], source: 'local' }]);
  });
});
