import type { IntentResult, VisionTask } from '@triplef/agent/schemas';
import { describe, expect, it, vi } from 'vitest';

import type { HarnessContext } from '../../../services/context/harness-context.types.js';

import { buildVisionTasks } from './build-vision-tasks.helper.js';

function createPdfTask(): VisionTask {
  return {
    operation: 'pdf-page',
    task: 'Transcribe doc.pdf',
    preprocessing: { resize: false, variants: [] },
    documentName: 'doc.pdf',
    pageCount: 1,
    pages: [
      {
        pageNumber: 1,
        hash: 'pdf-page-hash',
        name: 'doc.pdf · page 1',
        url: '/storage/pdf-page-hash',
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
        plan: { images: { resize: true, variants: [] } },
        contextSummary: '',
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

describe('buildVisionTasks', () => {
  it('builds an authoritative comparison task with enabled preprocessing', () => {
    const ctx = createContext({
      processedMeta: [
        { name: 'a.png', type: 'image/png', hash: 'a', size: 4 },
        { name: 'b.png', type: 'image/png', hash: 'b', size: 4 },
      ],
      lastUserPrompt: 'Compare these',
    });
    if (ctx.outputs.intent) {
      ctx.outputs.intent.template = 'compare';
      ctx.outputs.intent.contextSummary = 'Focus on differences';
      ctx.outputs.intent.plan = {
        images: { resize: false, variants: ['grayscale', 'denoised'] },
      };
    }
    ctx.filters.preprocessing = {
      enabled: true,
      variants: { grayscale: true, denoised: false },
    };
    const buildFileUrl = vi.fn(
      (_session, _conversation, hash: string) => `/storage/${hash}`,
    );

    const tasks = buildVisionTasks({ ctx, buildFileUrl });

    expect(tasks).toHaveLength(1);
    expect(tasks[0]).toMatchObject({
      operation: 'compare',
      task: 'Compare these\nFocus on differences',
      preprocessing: { resize: false, variants: ['grayscale'] },
      images: [
        { hash: 'a', url: '/storage/a' },
        { hash: 'b', url: '/storage/b' },
      ],
    });
    expect(buildFileUrl).toHaveBeenCalledWith(
      'session-1',
      'conversation-1',
      'a',
    );
  });

  it('does not duplicate rendered PDF pages as an image task', () => {
    const pdfTask = createPdfTask();
    const ctx = createContext({
      visionTasks: [pdfTask],
      processedMeta: [
        {
          name: 'doc.pdf · page 1',
          type: 'image/jpeg',
          hash: 'pdf-page-hash',
        },
      ],
    });

    expect(
      buildVisionTasks({
        ctx,
        buildFileUrl: vi.fn(),
      }),
    ).toEqual([pdfTask]);
  });
});
