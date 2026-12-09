import type { VisionTask } from '@triplef/agent/schemas';

import { resolveSelectedPageIndexes } from '../../helpers/resolve-selected-page-indexes.helper.js';

import type { CreateVisionPdfTaskParams } from './create-vision-pdf-task.helper.types.js';

/** Build deferred PDF work from serializable stored-page references. */
export function createVisionPdfTask(
  params: CreateVisionPdfTaskParams,
): VisionTask | undefined {
  const { entry, manifest } = params;
  const selected = resolveSelectedPageIndexes(
    manifest.pageHashes,
    params.referencedImageHashes,
  );
  if (selected.length === 0) return undefined;
  return {
    operation: 'pdf-page',
    task: `Transcribe the selected pages of ${entry.name}`,
    preprocessing: { resize: false, variants: [] },
    documentName: entry.name,
    pageCount: manifest.pageHashes.length,
    pages: selected.map((index) => {
      const hash = manifest.pageHashes[index];
      const pageNumber = index + 1;
      return {
        url: params.buildFileUrl(params.sessionId, params.conversationId, hash),
        name: `${entry.name} · page ${pageNumber}`,
        hash,
        mimeType: 'image/jpeg',
        pageNumber,
      };
    }),
  };
}
