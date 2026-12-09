import type { VisionTask } from '@triplef/agent/schemas';
import { describe, expect, it, vi } from 'vitest';

import type { ObjectStorageService } from '../../../../object-storage/services/object-storage.service.js';
import type { DomainUnitContext } from '../../registry/domain-unit-context.model.js';
import type { DomainWorkerExecutionParams } from '../../registry/domain-worker.model.js';
import type { DomainWorkerExecutorService } from '../../registry/domain-worker-executor.service.js';
import type { ImagePlanExecutionService } from '../image-plan-execution.service.js';
import type { VisionImageResponseService } from '../vision-image-response.service.js';
import type { VisionToolProvider } from '../vision-tool.provider.js';

import { VisionImageExecutionService } from './vision-image-execution.service.js';

function createParams(task: VisionTask): DomainWorkerExecutionParams {
  const ctx: DomainUnitContext = {
    requestId: 'request-1',
    unitId: 'vision-1',
    domain: 'vision',
    sessionId: 'session-1',
    filters: { conversationId: 'conversation-1' },
    model: 'vision-model',
    request: {
      model: 'vision-model',
      messages: [],
      options: { num_ctx: 4096 },
      stream: false,
      keep_alive: '5m',
      think: undefined,
    },
    abortSignal: new AbortController().signal,
    responseTemplate: 'describe',
    getDate: false,
    input: { dataType: 'vision.task', schemaVersion: 1, data: task },
    inputs: [],
    attachments: [{ name: 'image.png', type: 'image/png', hash: 'image-hash' }],
    documents: [],
    buffers: [Buffer.from('image')],
    processedMeta: [],
    toolResults: [],
  };
  return {
    ctx,
    unit: {
      id: 'vision-1',
      domain: 'vision',
      task: task.task,
      dependsOn: [],
      input: { dataType: 'vision.task', schemaVersion: 1, data: task },
      required: true,
      activation: 'classifier',
    },
  };
}

describe('VisionImageExecutionService', () => {
  it('accumulates planning and response usage and returns terminal effects', async () => {
    const tools = {
      createTools: vi.fn(() => ({ preprocessingTool: {} })),
    } as unknown as VisionToolProvider;
    const executor = {
      execute: vi.fn(async () => ({
        toolResults: [],
        usage: { inputTokens: 1, outputTokens: 1 },
      })),
    } as unknown as DomainWorkerExecutorService;
    const imagePlans = {
      prepareImages: vi.fn(async () => ({
        buffers: [Buffer.from('resized')],
        processedMeta: [],
        availableVariants: [],
        requestedVariants: [],
      })),
      generateRequestedVariants: vi.fn(async () => ({
        buffers: [Buffer.from('resized')],
        processedMeta: [],
      })),
    } as unknown as ImagePlanExecutionService;
    const data = {
      category: 'Description',
      title: 'Title',
      subtitle: '',
      sectionContent: '',
      keyFindings: [],
      sources: [],
    };
    const imageResponses = {
      execute: vi.fn(async () => ({
        operation: 'describe' as const,
        result: data,
        content: JSON.stringify(data),
        data,
        usage: { inputTokens: 5, outputTokens: 3 },
      })),
    } as unknown as VisionImageResponseService;
    const objectStorage = {
      buildFileUrl: vi.fn(),
    } as unknown as ObjectStorageService;
    const service = new VisionImageExecutionService(
      tools,
      executor,
      imagePlans,
      imageResponses,
      objectStorage,
    );
    const task: VisionTask = {
      operation: 'describe',
      task: 'Describe',
      images: [
        {
          hash: 'image-hash',
          name: 'image.png',
          url: '/storage/image-hash',
          mimeType: 'image/png',
        },
      ],
      preprocessing: { resize: true, variants: [] },
    };

    const result = await service.execute(createParams(task), task);

    expect(executor.execute).toHaveBeenCalledOnce();
    expect(result.status).toBe('done');
    expect(result.usage).toEqual({ inputTokens: 6, outputTokens: 4 });
    expect(result.effects).toMatchObject({
      visionContent: expect.any(String),
      visionData: { title: 'Title' },
    });
  });
});
