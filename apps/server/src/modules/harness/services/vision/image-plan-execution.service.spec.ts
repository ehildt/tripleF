import { Test } from '@nestjs/testing';
import type { IntentResult } from '@triplef/agent/schemas';
import { describe, expect, it, vi } from 'vitest';

import type { PreprocessedImage } from '../../../sharp/dtos/sharp-options.dto.js';
import { SharpService } from '../../../sharp/services/sharp.service.js';
import type { HarnessContext } from '../context/harness-context.types.js';
import { ImagePlanExecutionService } from '../vision/image-plan-execution.service.js';
import type { ImagePlanPreparation } from '../vision/image-plan-execution.service.types.js';

function createIntent(overrides: Partial<IntentResult> = {}): IntentResult {
  return {
    template: 'describe',
    prompt: 'default',
    tools: [],
    getDate: true,
    imageCount: 0,
    videoCount: 0,
    reasoning: '',
    contextSummary: '',
    needsClarification: false,
    language: 'en',
    contentLanguages: [],
    contentCreator: '',
    plan: {},
    ...overrides,
    executionPlan: overrides.executionPlan ?? [],
  };
}

function createContext(
  overrides: Partial<HarnessContext> = {},
): HarnessContext {
  return {
    requestId: 'req-1',
    activeDomains: [],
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
    stream: false,
    hasNewImages: true,
    abortSignal: new AbortController().signal,
    steps: new Map(),
    outputs: {
      toolResults: [],
      selectedPlan: [],
      domainDependencies: [],
      domainSubscriptions: [],
      domainResults: [],
    },
    done: false,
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
      intent: createIntent({
        plan: { images: { resize: true, variants: ['grayscale', 'denoised'] } },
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
      intent: createIntent({
        plan: { images: { resize: false, variants: [] } },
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
