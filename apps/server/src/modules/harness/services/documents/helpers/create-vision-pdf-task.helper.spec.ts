import { describe, expect, it } from 'vitest';

import type { DocumentManifest } from '../../../helpers/documents/document-manifest.helper.js';

import { createVisionPdfTask } from './create-vision-pdf-task.helper.js';

const manifest: DocumentManifest = {
  kind: 'pdf',
  name: 'doc.pdf',
  pageHashes: ['p1', 'p2', 'p3'],
  text: '',
};

function createParams(referencedImageHashes: ReadonlySet<string>) {
  return {
    sessionId: 'session-1',
    conversationId: 'conversation-1',
    entry: {
      name: 'doc.pdf',
      type: 'application/pdf',
      hash: 'doc-hash',
      size: 0,
    },
    manifest,
    referencedImageHashes,
    buildFileUrl: (
      _session: string | undefined,
      _conversation: string | undefined,
      hash: string,
    ) => `/storage/${hash}`,
  };
}

describe('createVisionPdfTask', () => {
  it('creates one typed task for the selected stored pages', () => {
    expect(createVisionPdfTask(createParams(new Set(['p1', 'p3'])))).toEqual({
      operation: 'pdf-page',
      task: 'Transcribe the selected pages of doc.pdf',
      preprocessing: { resize: false, variants: [] },
      documentName: 'doc.pdf',
      pageCount: 3,
      pages: [
        {
          pageNumber: 1,
          hash: 'p1',
          name: 'doc.pdf · page 1',
          url: '/storage/p1',
          mimeType: 'image/jpeg',
        },
        {
          pageNumber: 3,
          hash: 'p3',
          name: 'doc.pdf · page 3',
          url: '/storage/p3',
          mimeType: 'image/jpeg',
        },
      ],
    });
  });

  it('returns undefined when the manifest contains no pages', () => {
    expect(
      createVisionPdfTask({
        ...createParams(new Set()),
        manifest: { ...manifest, pageHashes: [] },
      }),
    ).toBeUndefined();
  });
});
