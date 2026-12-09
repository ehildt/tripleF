import type { DocumentSection } from '../../../helpers/documents/document-section.types.js';

import type { CreateDocumentSectionParams } from './create-document-section.helper.types.js';

/** Create one original's model-facing text section for prompts or indexing. */
export function createDocumentSection(
  params: CreateDocumentSectionParams,
): DocumentSection {
  const { entry, text } = params;
  return {
    name: entry.name,
    text,
    url: params.buildFileUrl(
      params.sessionId,
      params.conversationId,
      entry.hash,
    ),
    mimeType: entry.type,
    sizeBytes: entry.size,
    originalHash: entry.hash,
  };
}
