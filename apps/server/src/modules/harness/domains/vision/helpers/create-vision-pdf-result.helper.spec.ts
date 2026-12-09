import type { VisionTask } from '@triplef/agent/schemas';

import { createVisionPdfResult } from './create-vision-pdf-result.helper.js';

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

describe('createVisionPdfResult', () => {
  it('preserves the PDF discriminant and serializable page references', () => {
    expect(
      createVisionPdfResult({
        task,
        result: {
          documentName: 'doc.pdf',
          pageCount: 1,
          pages: [{ pageNumber: 1, text: 'Page text' }],
        },
        usage: { inputTokens: 2, outputTokens: 1 },
      }),
    ).toEqual({
      operation: 'pdf-page',
      outputType: 'vision.pdf-page',
      schemaVersion: 1,
      result: {
        documentName: 'doc.pdf',
        pageCount: 1,
        pages: [{ pageNumber: 1, text: 'Page text' }],
      },
      processedMedia: [
        {
          sourceRef: '/storage/page-hash',
          url: '/storage/page-hash',
          name: 'doc.pdf · page 1',
          hash: 'page-hash',
          mimeType: 'image/jpeg',
          variant: 'original',
          pageNumber: 1,
        },
      ],
      usage: { inputTokens: 2, outputTokens: 1 },
    });
  });
});
