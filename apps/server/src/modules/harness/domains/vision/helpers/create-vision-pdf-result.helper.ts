import {
  VisionPdfPageDataDescriptor,
  type VisionResult,
} from '@triplef/agent/schemas';

import type { CreateVisionPdfResultParams } from './create-vision-pdf-result.helper.types.js';

/** Create the discriminated PDF result with serializable processed-page references. */
export function createVisionPdfResult(
  params: CreateVisionPdfResultParams,
): Extract<VisionResult, { operation: 'pdf-page' }> {
  return {
    operation: 'pdf-page',
    outputType: VisionPdfPageDataDescriptor.dataType,
    schemaVersion: VisionPdfPageDataDescriptor.schemaVersion,
    result: params.result,
    processedMedia: params.task.pages.map((page) => ({
      sourceRef: page.url,
      url: page.url,
      name: page.name,
      hash: page.hash,
      mimeType: page.mimeType,
      variant: 'original',
      pageNumber: page.pageNumber,
    })),
    usage: params.usage,
  };
}
