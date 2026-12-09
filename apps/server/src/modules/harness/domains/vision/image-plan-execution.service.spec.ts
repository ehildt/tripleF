import { Test } from '@nestjs/testing';
import { describe, expect, it, vi } from 'vitest';

import type { PreprocessedImage } from '../../../sharp/dtos/sharp-options.dto.js';
import { SharpService } from '../../../sharp/services/sharp.service.js';
import type { DomainUnitContext } from '../registry/domain-unit-context.model.js';

import { ImagePlanExecutionService } from './image-plan-execution.service.js';
import type { VisionImageTask } from './image-plan-execution.service.types.js';
import type { ImagePlanPreparation } from './image-plan-execution.service.types.js';

function createTask(overrides: Partial<VisionImageTask> = {}): VisionImageTask {
  return {
    operation: 'describe',
    task: 'Describe the image',
    images: [
      {
        url: '/storage/test.png',
        name: 'test.png',
        hash: 'abc',
        mimeType: 'image/png',
      },
    ],
    preprocessing: { resize: true, variants: [] },
    ...overrides,
  };
}

function createContext(
  overrides: Partial<DomainUnitContext> = {},
): DomainUnitContext {
  return {
    requestId: 'req-1',
    unitId: 'vision-1',
    domain: 'vision',
    filters: {},
    model: 'model',
    request: {
      messages: [],
      options: { num_ctx: 4096 },
      stream: false,
      model: 'model',
      keep_alive: '5m',
      think: undefined,
    },
    processedMeta: [{ name: 'test.png', type: 'image/png', hash: 'abc' }],
    buffers: [Buffer.from('img')],
    abortSignal: new AbortController().signal,
    getDate: false,
    inputs: [],
    attachments: [],
    documents: [],
    toolResults: [],
    ...overrides,
  };
}

function createProcessedImage(
  buffer: string,
  variant = 'original',
): PreprocessedImage {
  return {
    buffer: Buffer.from(buffer),
    meta: {
      name: `${variant}.png`,
      type: 'image/png',
      hash: variant,
      variant,
    },
    variant,
    description: variant,
  };
}

describe('ImagePlanExecutionService', () => {
  async function createService() {
    const module = await Test.createTestingModule({
      providers: [
        ImagePlanExecutionService,
        {
          provide: SharpService,
          useValue: {
            resizeImages: vi.fn(),
            generateVariants: vi.fn(),
          },
        },
      ],
    }).compile();
    return {
      service: module.get(ImagePlanExecutionService),
      sharp: module.get(SharpService),
    };
  }

  it('resizes images by default and returns only enabled planned variants', async () => {
    const { service, sharp } = await createService();
    vi.mocked(sharp.resizeImages).mockResolvedValue([
      createProcessedImage('resized'),
    ]);
    const ctx = createContext({
      filters: {
        preprocessing: {
          enabled: true,
          variants: { grayscale: true, denoised: false },
        },
      },
    });

    const result = await service.prepareImages({
      ctx,
      task: createTask({
        preprocessing: { resize: true, variants: ['grayscale', 'denoised'] },
      }),
    });

    expect(sharp.resizeImages).toHaveBeenCalledWith(
      ctx.buffers,
      ctx.processedMeta,
      ctx.filters.preprocessing,
    );
    expect(result.buffers[0]).toEqual(Buffer.from('resized'));
    expect(result.availableVariants).toEqual(['grayscale']);
    expect(result.requestedVariants).toEqual(['grayscale']);
  });

  it('does not resize when the image plan disables resizing', async () => {
    const { service, sharp } = await createService();

    await service.prepareImages({
      ctx: createContext(),
      task: createTask({
        preprocessing: { resize: false, variants: [] },
      }),
    });

    expect(sharp.resizeImages).not.toHaveBeenCalled();
  });

  it('generates deduplicated enabled variants requested by plan and tools', async () => {
    const { service, sharp } = await createService();
    vi.mocked(sharp.generateVariants).mockResolvedValue([
      createProcessedImage('gray', 'grayscale'),
    ]);
    const ctx = createContext({
      filters: { preprocessing: { enabled: true } },
    });
    const preparation: ImagePlanPreparation = {
      buffers: ctx.buffers,
      processedMeta: ctx.processedMeta,
      availableVariants: ['grayscale', 'clahe'],
      requestedVariants: ['grayscale'],
    };

    const result = await service.generateRequestedVariants({
      ctx,
      preparation,
      toolRequestedVariants: ['grayscale', 'clahe'],
    });

    expect(sharp.generateVariants).toHaveBeenCalledWith(
      preparation.buffers,
      preparation.processedMeta,
      ['grayscale', 'clahe'],
      ctx.filters.preprocessing,
    );
    expect(result.buffers).toHaveLength(2);
    expect(result.processedMeta[1].variant).toBe('grayscale');
  });

  it('does not invoke Sharp for variants that are not enabled', async () => {
    const { service, sharp } = await createService();
    const ctx = createContext();
    const preparation: ImagePlanPreparation = {
      buffers: ctx.buffers,
      processedMeta: ctx.processedMeta,
      availableVariants: [],
      requestedVariants: [],
    };

    const result = await service.generateRequestedVariants({
      ctx,
      preparation,
      toolRequestedVariants: ['grayscale'],
    });

    expect(sharp.generateVariants).not.toHaveBeenCalled();
    expect(result.buffers).toBe(preparation.buffers);
  });
});
