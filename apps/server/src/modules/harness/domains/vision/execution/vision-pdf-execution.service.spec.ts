import type { VisionTask } from '@triplef/agent/schemas';
import { describe, expect, it, vi } from 'vitest';

import type { PdfVisionTaskService } from '../../../services/documents/pdf-vision/pdf-vision-task.service.js';
import type { DomainUnitContext } from '../../registry/domain-unit-context.model.js';
import type { DomainWorkerExecutionParams } from '../../registry/domain-worker.model.js';

import { VisionPdfExecutionService } from './vision-pdf-execution.service.js';

function createParams(
  task: Extract<VisionTask, { operation: 'pdf-page' }>,
): DomainWorkerExecutionParams {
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
    getDate: false,
    input: { dataType: 'vision.task', schemaVersion: 1, data: task },
    inputs: [],
    attachments: [],
    documents: [
      {
        name: 'doc.pdf',
        type: 'application/pdf',
        hash: 'doc-hash',
        size: 10,
      },
    ],
    buffers: [],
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

describe('VisionPdfExecutionService', () => {
  it('accumulates page usage and creates the typed PDF result', async () => {
    const documents = {
      describePdfTask: vi.fn(async (params) => {
        params.onUsage?.({ inputTokens: 2, outputTokens: 1 });
        return {
          documentName: 'doc.pdf',
          pageCount: 1,
          pages: [{ pageNumber: 1, text: 'Page text' }],
        };
      }),
    } as unknown as PdfVisionTaskService;
    const service = new VisionPdfExecutionService(documents);
    const task: Extract<VisionTask, { operation: 'pdf-page' }> = {
      operation: 'pdf-page',
      task: 'Transcribe',
      documentName: 'doc.pdf',
      pageCount: 1,
      pages: [
        {
          pageNumber: 1,
          hash: 'page-hash',
          name: 'doc.pdf · page 1',
          url: '/storage/page-hash',
          mimeType: 'image/jpeg',
        },
      ],
      preprocessing: { resize: false, variants: [] },
    };

    const result = await service.execute(createParams(task), task);

    expect(result.status).toBe('done');
    expect(result.usage).toEqual({ inputTokens: 2, outputTokens: 1 });
    expect(result.status === 'done' && result.output).toMatchObject({
      operation: 'pdf-page',
      outputType: 'vision.pdf-page',
      result: { pages: [{ pageNumber: 1, text: 'Page text' }] },
    });
    expect(documents.describePdfTask).toHaveBeenCalledOnce();
  });
});
