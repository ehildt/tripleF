import { describe, expect, it, vi } from 'vitest';

import { createDocumentSection } from './create-document-section.helper.js';

describe('createDocumentSection', () => {
  it('maps original metadata and content into a model-facing section', () => {
    const buildFileUrl = vi.fn(() => '/storage/doc-hash');

    expect(
      createDocumentSection({
        sessionId: 'session-1',
        conversationId: 'conversation-1',
        entry: {
          name: 'notes.docx',
          type: 'application/docx',
          hash: 'doc-hash',
          size: 42,
        },
        text: 'Extracted text',
        buildFileUrl,
      }),
    ).toEqual({
      name: 'notes.docx',
      text: 'Extracted text',
      url: '/storage/doc-hash',
      mimeType: 'application/docx',
      sizeBytes: 42,
      originalHash: 'doc-hash',
    });
    expect(buildFileUrl).toHaveBeenCalledWith(
      'session-1',
      'conversation-1',
      'doc-hash',
    );
  });
});
