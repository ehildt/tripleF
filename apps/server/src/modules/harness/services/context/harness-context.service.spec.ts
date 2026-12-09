import { Test, TestingModule } from '@nestjs/testing';
import type { VisionTask } from '@triplef/agent/schemas';
import { Job } from 'bullmq';
import { describe, expect, it, vi } from 'vitest';

import { ObjectStorageService } from '../../../object-storage/services/object-storage.service.js';
import { OllamaConfigService } from '../../../ollama/configs/ollama-config.service.js';
import { SharpService } from '../../../sharp/services/sharp.service.js';
import { HarnessJobPayload } from '../../dtos/harness-job.dto.js';
import { HarnessStepRegistryService } from '../engine/harness-step-registry.service.js';

import { DocumentContextService } from './documents/document-context.service.js';
import type { ResolveDocumentContextParams } from './documents/document-context.service.types.js';
import { ImageContextService } from './images/image-context.service.js';
import type { ResolveImageContextParams } from './images/image-context.service.types.js';
import { HarnessContextService } from './harness-context.service.js';

type HarnessJobPayloadInput = Omit<HarnessJobPayload, 'kind' | 'requestId'> & {
  requestId?: string;
};

function createJob(payload: HarnessJobPayloadInput): Job<HarnessJobPayload> {
  return {
    name: 'req-1',
    data: {
      ...payload,
      kind: 'parent-request',
      requestId: payload.requestId ?? 'req-1',
    },
  } as Job<HarnessJobPayload>;
}

describe('HarnessContextService', () => {
  let service: HarnessContextService;
  let documents: DocumentContextService;
  let images: ImageContextService;
  let objectStorage: ObjectStorageService;

  beforeEach(async () => {
    const registry = new HarnessStepRegistryService();
    for (const id of [
      'interpret',
      'execute',
      'sanitize',
      'respond',
      'vectorize',
    ] as const) {
      registry.addStep({ id, handler: { execute: vi.fn() } });
    }

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HarnessContextService,
        {
          provide: DocumentContextService,
          useValue: {
            resolve: vi.fn(async (params: ResolveDocumentContextParams) => ({
              originals: params.incoming,
              pageImageMeta: [],
              textSections: [],
              promptSections: [],
              visionTasks: [],
            })),
          },
        },
        {
          provide: ImageContextService,
          useValue: {
            resolve: vi.fn(async (params: ResolveImageContextParams) => ({
              buffers: [],
              processedMeta: params.imageMeta,
              visionExcluded: false,
            })),
          },
        },
        {
          provide: ObjectStorageService,
          useValue: {
            buildFileUrl: vi.fn(() => '/api/v1/object-storage/s/c/h'),
          },
        },
        {
          provide: OllamaConfigService,
          useValue: { config: { keepAlive: '5m' } },
        },
        {
          provide: SharpService,
          useValue: {
            buildOptions: vi.fn().mockReturnValue(undefined),
          },
        },
        {
          provide: HarnessStepRegistryService,
          useValue: {
            createRequestRegistry: vi.fn(() =>
              registry.createRequestRegistry(),
            ),
          },
        },
      ],
    }).compile();

    service = module.get<HarnessContextService>(HarnessContextService);
    documents = module.get<DocumentContextService>(DocumentContextService);
    images = module.get<ImageContextService>(ImageContextService);
    objectStorage = module.get<ObjectStorageService>(ObjectStorageService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('throws when meta is not an array', async () => {
    const job = createJob({
      meta: {} as unknown as HarnessJobPayload['meta'],
      filters: {},
    });

    await expect(service.buildContext(job)).rejects.toThrow('Invalid meta');
    expect(documents.resolve).not.toHaveBeenCalled();
    expect(images.resolve).not.toHaveBeenCalled();
  });

  it('builds core context without image work', async () => {
    const job = createJob({
      meta: [],
      filters: {
        model: 'model',
        prompt: [{ role: 'user', content: 'hello' }],
      },
    });

    const ctx = await service.buildContext(job);

    expect(images.resolve).toHaveBeenCalledWith(
      expect.objectContaining({ imageMeta: [], model: 'model' }),
    );
    expect(
      ctx.request.messages.some((message) => message.role === 'user'),
    ).toBe(true);
    expect(ctx.buffers).toEqual([]);
    expect(ctx.outputs.selectedPlan).toEqual([]);
    expect(ctx.outputs.domainDependencies).toEqual([]);
    expect(ctx.outputs.domainSubscriptions).toEqual([]);
    expect(ctx.outputs.domainResults).toEqual([]);
    expect(ctx.outputs.domainEvents).toEqual([]);
  });

  it('uses the explicit payload request ID instead of the BullMQ job name', async () => {
    const job = createJob({
      requestId: 'payload-request',
      meta: [],
      filters: { model: 'model', prompt: [{ role: 'user', content: 'hello' }] },
    });
    job.name = 'different-job-name';

    await expect(service.buildContext(job)).resolves.toMatchObject({
      requestId: 'payload-request',
    });
  });

  it('normalizes a legacy queued parent through filters.requestId', async () => {
    const job = {
      name: 'unrelated-job-name',
      data: {
        meta: [],
        filters: {
          requestId: 'legacy-request',
          model: 'model',
          prompt: [{ role: 'user', content: 'hello' }],
        },
      },
    } as unknown as Job<HarnessJobPayload>;

    await expect(service.buildContext(job)).resolves.toMatchObject({
      requestId: 'legacy-request',
    });
  });

  it('assembles supported image results from the image context owner', async () => {
    const meta = [{ name: 'test.png', type: 'image/png', hash: 'abc' }];
    const buffers = [Buffer.from('img')];
    vi.mocked(images.resolve).mockResolvedValue({
      buffers,
      processedMeta: meta,
      visionExcluded: false,
    });

    const ctx = await service.buildContext(
      createJob({
        meta,
        filters: {
          model: 'model',
          sessionId: 'sess-1',
          prompt: [{ role: 'user', content: 'describe this' }],
        },
      }),
    );

    expect(images.resolve).toHaveBeenCalledWith({
      sessionId: 'sess-1',
      conversationId: undefined,
      imageMeta: meta,
      model: 'model',
      imageBehaviorEnabled: true,
    });
    expect(ctx.buffers).toBe(buffers);
    expect(
      ctx.request.messages.find((message) => message.role === 'user'),
    ).toMatchObject({ images: buffers });
    expect(ctx.steps.has('execute')).toBe(true);
    expect(ctx.steps.has('vectorize')).toBe(true);
  });

  it('passes merged referenced and new images to both context owners', async () => {
    const referenced = {
      name: 'ref.png',
      type: 'image/*',
      hash: 'ref-hash',
      source: 'local' as const,
    };
    const incoming = {
      name: 'new.png',
      type: 'image/png',
      hash: 'new-hash',
    };

    const ctx = await service.buildContext(
      createJob({
        meta: [incoming],
        filters: {
          model: 'model',
          sessionId: 'sess-1',
          sessionMetadata: JSON.stringify({
            images: [{ name: 'ref.png', hash: 'ref-hash' }],
          }),
        },
      }),
    );

    expect(images.resolve).toHaveBeenCalledWith(
      expect.objectContaining({ imageMeta: [referenced, incoming] }),
    );
    expect(documents.resolve).toHaveBeenCalledWith(
      expect.objectContaining({ attachedImages: [referenced, incoming] }),
    );
    expect(ctx.processedMeta).toEqual([referenced, incoming]);
  });

  it('preserves image-before-document file-reference ordering', async () => {
    const image = { name: 'new.png', type: 'image/png', hash: 'image-hash' };
    const referencedDocument = {
      name: 'referenced.txt',
      type: '',
      hash: 'referenced-doc',
    };
    const incomingDocument = {
      name: 'fresh.pdf',
      type: 'application/pdf',
      hash: 'new-doc',
    };
    vi.mocked(documents.resolve).mockResolvedValue({
      originals: [referencedDocument, incomingDocument],
      pageImageMeta: [],
      textSections: [],
      promptSections: [],
      visionTasks: [],
    });
    vi.mocked(objectStorage.buildFileUrl).mockImplementation(
      (_sessionId, _conversationId, hash) => `/files/${hash}`,
    );

    const ctx = await service.buildContext(
      createJob({
        meta: [image, incomingDocument],
        filters: {
          model: 'model',
          sessionId: 'sess-1',
          sessionMetadata: JSON.stringify({
            originals: [{ name: 'referenced.txt', hash: 'referenced-doc' }],
          }),
        },
      }),
    );

    expect(ctx.files).toEqual([
      { name: 'new.png', url: '/files/image-hash' },
      { name: 'referenced.txt', url: '/files/referenced-doc' },
      { name: 'fresh.pdf', url: '/files/new-doc' },
    ]);
  });

  it('uses truncated prompt sections while retaining full document context', async () => {
    const fullSection = {
      name: 'doc.txt',
      text: 'abcdef',
      url: '/files/doc',
    };
    const promptSection = { ...fullSection, text: 'abc' };
    const visionTasks: VisionTask[] = [
      {
        operation: 'describe',
        task: 'Describe the image',
        images: [
          {
            url: '/files/image',
            name: 'image.png',
            hash: 'image-hash',
            mimeType: 'image/png',
          },
        ],
        preprocessing: { resize: true, variants: [] },
      },
    ];
    vi.mocked(documents.resolve).mockResolvedValue({
      originals: [],
      pageImageMeta: [],
      textSections: [fullSection],
      promptSections: [promptSection],
      visionTasks,
    });

    const ctx = await service.buildContext(
      createJob({ meta: [], filters: { model: 'model' } }),
    );

    expect(ctx.documentSections).toEqual([fullSection]);
    expect(ctx.visionTasks).toBe(visionTasks);
    expect(
      ctx.request.messages.some(
        (message) =>
          typeof message.content === 'string' &&
          message.content.includes('abc') &&
          !message.content.includes('abcdef'),
      ),
    ).toBe(true);
  });

  it('captures the last user prompt', async () => {
    const ctx = await service.buildContext(
      createJob({
        meta: [],
        filters: {
          model: 'model',
          prompt: [
            { role: 'user', content: 'first' },
            { role: 'assistant', content: 'ok' },
            { role: 'user', content: 'last' },
          ],
        },
      }),
    );

    expect(ctx.lastUserPrompt).toBe('last');
  });

  it('applies image exclusion results to the assembled context and request', async () => {
    vi.mocked(images.resolve).mockResolvedValue({
      buffers: [],
      processedMeta: [],
      visionExcluded: true,
      notice: 'Images were excluded',
    });

    const ctx = await service.buildContext(
      createJob({
        meta: [{ name: 'test.png', type: 'image/png', hash: 'abc' }],
        filters: {
          model: 'text-model',
          sessionId: 'sess-1',
          hasNewImages: true,
          prompt: [{ role: 'user', content: 'what is this' }],
        },
      }),
    );

    expect(ctx.buffers).toEqual([]);
    expect(ctx.processedMeta).toEqual([]);
    expect(ctx.visionExcluded).toBe(true);
    expect(ctx.hasNewImages).toBe(false);
    expect(
      ctx.request.messages.some(
        (message) =>
          message.role === 'system' &&
          typeof message.content === 'string' &&
          message.content.includes('Images were excluded'),
      ),
    ).toBe(true);
    expect(
      ctx.request.messages.every(
        (message) => !('images' in message) || message.images === undefined,
      ),
    ).toBe(true);
  });
});
