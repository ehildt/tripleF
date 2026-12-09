import type { VisionTask } from '@triplef/agent/schemas';
import { describe, expect, it, vi } from 'vitest';

import type { ObjectStorageService } from '../../../object-storage/services/object-storage.service.js';
import type { CompiledDomainUnit } from '../../helpers/planning/compile-domain-plan.helper.types.js';
import type { PdfVisionTaskService } from '../../services/documents/pdf-vision/pdf-vision-task.service.js';
import type { DomainUnitContext } from '../registry/domain-unit-context.model.js';
import type { DomainWorkerExecutorService } from '../registry/domain-worker-executor.service.js';

import { VisionImageExecutionService } from './execution/vision-image-execution.service.js';
import { VisionPdfExecutionService } from './execution/vision-pdf-execution.service.js';
import type { ImagePlanExecutionService } from './image-plan-execution.service.js';
import type { VisionImageResponseService } from './vision-image-response.service.js';
import type { VisionToolProvider } from './vision-tool.provider.js';
import { VisionWorkerService } from './vision-worker.service.js';

function imageTask(): VisionTask {
  return {
    operation: 'describe',
    task: 'Describe the attached image',
    images: [
      {
        url: '/storage/image-hash',
        name: 'image.png',
        hash: 'image-hash',
        mimeType: 'image/png',
      },
    ],
    preprocessing: { resize: true, variants: [] },
  };
}

function pdfTask(): VisionTask {
  return {
    operation: 'pdf-page',
    task: 'Transcribe the document',
    documentName: 'doc.pdf',
    pageCount: 1,
    pages: [
      {
        pageNumber: 1,
        url: '/storage/page-hash',
        name: 'doc.pdf · page 1',
        hash: 'page-hash',
        mimeType: 'image/jpeg',
      },
    ],
    preprocessing: { resize: false, variants: [] },
  };
}

function createContext(task: VisionTask): DomainUnitContext {
  return {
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
    language: 'en',
    responseTemplate: task.operation === 'pdf-page' ? undefined : 'describe',
    getDate: false,
    input: { dataType: 'vision.task', schemaVersion: 1, data: task },
    inputs: [],
    attachments: [
      { name: 'image.png', type: 'image/png', hash: 'image-hash', size: 5 },
    ],
    documents:
      task.operation === 'pdf-page'
        ? [
            {
              name: 'doc.pdf',
              type: 'application/pdf',
              hash: 'doc-hash',
              size: 10,
            },
          ]
        : [],
    buffers: task.operation === 'pdf-page' ? [] : [Buffer.from('image')],
    processedMeta:
      task.operation === 'pdf-page'
        ? []
        : [{ name: 'image.png', type: 'image/png', hash: 'image-hash' }],
    toolResults: [],
  };
}

function createUnit(task: VisionTask): CompiledDomainUnit {
  return {
    id: 'vision-1',
    domain: 'vision',
    task: task.task,
    dependsOn: [],
    input: { dataType: 'vision.task', schemaVersion: 1, data: task },
    required: true,
    activation: 'classifier',
  };
}

function createWorker() {
  const tools = {
    createTools: vi.fn(() => ({})),
  } as unknown as VisionToolProvider;
  const executor = {
    execute: vi.fn(),
  } as unknown as DomainWorkerExecutorService;
  const preparation = {
    buffers: [Buffer.from('resized')],
    processedMeta: [
      {
        name: 'image.png',
        type: 'image/png',
        hash: 'resized-hash',
        variant: 'original',
      },
    ],
    availableVariants: [],
    requestedVariants: [],
  };
  const imagePlans = {
    prepareImages: vi.fn(async () => preparation),
    generateRequestedVariants: vi.fn(async () => ({
      buffers: preparation.buffers,
      processedMeta: preparation.processedMeta,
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
  const documents = {
    describePdfTask: vi.fn(),
  } as unknown as PdfVisionTaskService;
  const objectStorage = {
    buildFileUrl: vi.fn((_session, _conversation, hash) => `/storage/${hash}`),
  } as unknown as ObjectStorageService;
  const imageExecution = new VisionImageExecutionService(
    tools,
    executor,
    imagePlans,
    imageResponses,
    objectStorage,
  );
  const pdfExecution = new VisionPdfExecutionService(documents);
  const worker = new VisionWorkerService(tools, imageExecution, pdfExecution);
  return { worker, executor, imagePlans, imageResponses, documents };
}

describe('VisionWorkerService', () => {
  it('produces a typed describe result and parent-only terminal response effects', async () => {
    const { worker, executor, imageResponses } = createWorker();
    const task = imageTask();

    const result = await worker.execute({
      ctx: createContext(task),
      unit: createUnit(task),
    });

    expect(result.status).toBe('done');
    if (result.status !== 'done') throw new Error('Expected Vision output');
    expect(result.output).toMatchObject({
      operation: 'describe',
      outputType: 'vision.describe',
      schemaVersion: 1,
      result: { title: 'Title' },
      processedMedia: [
        {
          sourceRef: '/storage/image-hash',
          url: '/storage/resized-hash',
          hash: 'resized-hash',
        },
      ],
      usage: { inputTokens: 5, outputTokens: 3 },
    });
    expect(result.effects).toMatchObject({
      visionContent: expect.any(String),
      visionData: { title: 'Title' },
    });
    expect(executor.execute).not.toHaveBeenCalled();
    expect(imageResponses.execute).toHaveBeenCalledOnce();
  });

  it('executes one PDF unit through deferred sequential page description and accumulates usage', async () => {
    const { worker, documents, imageResponses } = createWorker();
    vi.mocked(documents.describePdfTask).mockImplementation(async (params) => {
      params.onUsage?.({ inputTokens: 2, outputTokens: 1 });
      return {
        documentName: 'doc.pdf',
        pageCount: 1,
        pages: [{ pageNumber: 1, text: 'Page text' }],
      };
    });
    const task = pdfTask();

    const result = await worker.execute({
      ctx: createContext(task),
      unit: createUnit(task),
    });

    expect(documents.describePdfTask).toHaveBeenCalledWith(
      expect.objectContaining({
        task,
        requestId: 'request-1',
        unitId: 'vision-1',
        domain: 'vision',
      }),
    );
    expect(result.status).toBe('done');
    if (result.status !== 'done') throw new Error('Expected Vision output');
    expect(result.output).toMatchObject({
      operation: 'pdf-page',
      outputType: 'vision.pdf-page',
      result: { pages: [{ pageNumber: 1, text: 'Page text' }] },
      usage: { inputTokens: 2, outputTokens: 1 },
    });
    expect(result.effects?.visionContent).toBeUndefined();
    expect(imageResponses.execute).not.toHaveBeenCalled();
  });

  it('keeps image output non-terminal when the primary template is not visual', async () => {
    const { worker } = createWorker();
    const task = imageTask();

    const result = await worker.execute({
      ctx: { ...createContext(task), responseTemplate: 'article' },
      unit: createUnit(task),
    });

    expect(result.status).toBe('done');
    expect(result.effects?.visionContent).toBeUndefined();
    expect(result.effects?.visionData).toBeUndefined();
    expect(result.effects?.buffers).toHaveLength(1);
  });

  it('rejects a missing typed task before invoking any execution dependency', async () => {
    const { worker, imageResponses, documents } = createWorker();
    const task = imageTask();
    const ctx = createContext(task);
    Object.assign(ctx, { input: undefined });

    await expect(
      worker.execute({ ctx, unit: createUnit(task) }),
    ).rejects.toThrow('Vision execution requires vision.task v1 input');
    expect(imageResponses.execute).not.toHaveBeenCalled();
    expect(documents.describePdfTask).not.toHaveBeenCalled();
  });
});
