import type { ConvertedDocumentPageImage } from '../documents/document-conversion.service.types.js';

/** Build a rendered page image entry for a pdf document. */
export function mapPageImage(
  hash: string,
  index: number,
  metaName: string,
): ConvertedDocumentPageImage {
  return {
    name: `${metaName} · page ${index + 1}`,
    hash,
    page: index + 1,
  };
}
