import type { IntentResult, VisionTask } from '@triplef/agent/schemas';
import { describe, expect, it, vi } from 'vitest';

import type { ObjectStorageService } from '../../../object-storage/services/object-storage.service.js';
import type { CompiledDomainPlan } from '../../helpers/planning/compile-domain-plan.helper.types.js';
import type { HarnessContext } from '../../services/context/harness-context.types.js';

import { VisionRoutingService } from './vision-routing.service.js';

function createPdfTask(documentName = 'doc.pdf'): VisionTask {
  return {
    operation: 'pdf-page',
    task: `Transcribe ${documentName}`,
    preprocessing: { resize: false, variants: [] },
    documentName,
    pageCount: 1,
    pages: [
      {
        pageNumber: 1,
        hash: `${documentName}-page-1`,
        name: `${documentName} · page 1`,
        url: `/storage/${documentName}-page-1`,
        mimeType: 'image/jpeg',
      },
    ],
  };
}

function createContext(
  overrides: Partial<HarnessContext> = {},
): HarnessContext {
  return {
    requestId: 'request-1',
    sessionId: 'session-1',
    filters: { conversationId: 'conversation-1' },
    model: 'model',
    request: { model: 'model', messages: [], stream: false, keep_alive: '5m' },
    processedMeta: [],
    buffers: [],
    documentOriginals: [],
    visionTasks: [],
    stream: false,
    hasNewImages: false,
    abortSignal: new AbortController().signal,
    steps: new Map(),
    outputs: {
      intent: {
        template: 'describe',
        prompt: 'default',
        plan: { images: { resize: true, variants: [] } },
        contextSummary: '',
        needsClarification: false,
      } as unknown as IntentResult,
      selectedPlan: [],
      domainDependencies: [],
      domainSubscriptions: [],
      domainResults: [],
      domainEvents: [],
      toolResults: [],
    },
    done: false,
    ...overrides,
  } as HarnessContext;
}

function createService(): VisionRoutingService {
  return new VisionRoutingService({
    buildFileUrl: vi.fn((_session, _conversation, hash) => `/storage/${hash}`),
  } as unknown as ObjectStorageService);
}

const emptyPlan: CompiledDomainPlan = {
  units: [],
  dependencies: [],
  subscriptions: [],
};

describe('VisionRoutingService', () => {
  it('adds one typed image unit from authoritative stored attachments', () => {
    const ctx = createContext({
      processedMeta: [
        { name: 'image.png', type: 'image/png', hash: 'image-hash', size: 4 },
      ],
      buffers: [Buffer.from('image')],
      hasNewImages: true,
      lastUserPrompt: 'What is shown?',
    });

    const result = createService().route({ ctx, plan: emptyPlan });

    expect(result.units).toHaveLength(1);
    expect(result.units[0]).toMatchObject({
      domain: 'vision',
      activation: 'classifier',
      required: true,
      input: {
        dataType: 'vision.task',
        schemaVersion: 1,
        data: {
          operation: 'describe',
          task: 'What is shown?',
          images: [
            {
              hash: 'image-hash',
              url: '/storage/image-hash',
              mimeType: 'image/png',
            },
          ],
        },
      },
    });
  });

  it('orders an added PDF producer before Research and records an exact-version subscription', () => {
    const plan: CompiledDomainPlan = {
      units: [
        {
          id: 'research',
          domain: 'research',
          task: 'Use the document evidence',
          dependsOn: [],
          required: true,
          activation: 'classifier',
        },
      ],
      dependencies: [],
      subscriptions: [],
    };

    const result = createService().route({
      ctx: createContext({
        visionTasks: [createPdfTask()],
        processedMeta: [
          {
            name: 'doc.pdf · page 1',
            type: 'image/jpeg',
            hash: 'doc.pdf-page-1',
          },
        ],
        buffers: [Buffer.from('rendered-page')],
      }),
      plan,
    });

    expect(result.units.map((unit) => unit.id)).toEqual([
      'vision-pdf-1',
      'research',
    ]);
    expect(result.units[1].dependsOn).toEqual(['vision-pdf-1']);
    expect(result.dependencies).toEqual([
      {
        producerUnitId: 'vision-pdf-1',
        consumerUnitId: 'research',
        required: true,
      },
    ]);
    expect(result.subscriptions).toEqual([
      expect.objectContaining({
        producerUnitId: 'vision-pdf-1',
        consumerUnitId: 'research',
        outputType: 'vision.result',
        schemaVersion: 1,
        activation: 'classifier',
      }),
    ]);
  });

  it('canonicalizes matching classifier input and rejects foreign attachment references', () => {
    const ctx = createContext({ visionTasks: [createPdfTask()] });
    const matching = createService().route({
      ctx,
      plan: {
        units: [
          {
            id: 'vision-custom',
            domain: 'vision',
            task: 'Transcribe the PDF',
            dependsOn: [],
            required: true,
            activation: 'classifier',
            input: {
              dataType: 'vision.task',
              schemaVersion: 1,
              data: createPdfTask(),
            },
          },
        ],
        dependencies: [],
        subscriptions: [],
      },
    });
    expect(matching.units).toHaveLength(1);
    expect(matching.units[0].input?.dataType).toBe('vision.task');

    const foreign = createPdfTask();
    if (foreign.operation === 'pdf-page') foreign.pages[0].hash = 'foreign';
    expect(() =>
      createService().route({
        ctx,
        plan: {
          units: [
            {
              id: 'vision-custom',
              domain: 'vision',
              task: 'Transcribe a foreign PDF',
              dependsOn: [],
              required: true,
              activation: 'classifier',
              input: {
                dataType: 'vision.task',
                schemaVersion: 1,
                data: foreign,
              },
            },
          ],
          dependencies: [],
          subscriptions: [],
        },
      }),
    ).toThrow('does not match the request attachments');
  });

  it('removes Vision units and their edges when Vision is excluded', () => {
    const result = createService().route({
      ctx: createContext({ visionExcluded: true }),
      plan: {
        units: [
          {
            id: 'vision',
            domain: 'vision',
            task: 'Analyze',
            dependsOn: [],
            required: true,
            activation: 'classifier',
          },
          {
            id: 'research',
            domain: 'research',
            task: 'Research without visual input',
            dependsOn: ['vision'],
            required: true,
            activation: 'classifier',
          },
        ],
        dependencies: [
          {
            producerUnitId: 'vision',
            consumerUnitId: 'research',
            required: true,
          },
        ],
        subscriptions: [],
      },
    });

    expect(result.units.map((unit) => unit.id)).toEqual(['research']);
    expect(result.units[0].dependsOn).toEqual([]);
    expect(result.dependencies).toEqual([]);
  });
});
