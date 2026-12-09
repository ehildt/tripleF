import type { FastifyMultipartMeta } from '../../dtos/harness-job.dto.js';
import type { DocumentManifest } from '../../helpers/documents/document-manifest.helper.js';

/** One uploaded original adapted from multipart transport for conversion. */
export interface DocumentConversionPayload {
  /** Original document bytes supplied by the upload. */
  buffer: Buffer;
  /** Object-storage metadata and content hash of the original. */
  meta: FastifyMultipartMeta;
}

/** One rendered PDF page returned by select-time document conversion. */
export interface ConvertedDocumentPageImage {
  /** Display label identifying the source document and page number. */
  name: string;
  /** Object-storage hash of the rendered page image. */
  hash: string;
  /** One-based page number within the source PDF. */
  page: number;
}

/** One converted original returned by the select-time documents workflow. */
export interface ConvertedDocumentResult {
  /** Original document filename. */
  name: string;
  /** Object-storage hash of the original document. */
  hash: string;
  /** MIME type reported for the original document. */
  type: string;
  /** Conversion kind selected from the document MIME type and filename. */
  kind: DocumentManifest['kind'];
  /** Rendered page images for PDFs; omitted for non-PDF documents. */
  pageImages?: ConvertedDocumentPageImage[];
}
