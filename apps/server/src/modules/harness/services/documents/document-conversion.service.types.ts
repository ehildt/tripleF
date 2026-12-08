import type { FastifyMultipartMeta } from '../../dtos/harness-job.dto.js';
import type { DocumentManifest } from '../../helpers/documents/document-manifest.helper.js';
import type { DocumentSection } from '../../helpers/documents/document-section.types.js';
import type { EncodedPdfPage } from '../../helpers/documents/re-encode-pdf-pages.helper.js';

/**
 * Boundary shapes of the document-conversion lane: what original-resolution
 * needs beyond the job record itself.
 */

/** Vision context for one turn (attachments only exist under a vision model). */
export interface ResolveOriginalsVision {
  /** Turn chat model — describes selected pdf pages that lack one. */
  model?: string;
  /** False when the turn's model lacks vision (pdf pages excluded this turn). */
  ready: boolean;
}

/** Model-facing content resolved from all originals in one conversation. */
export interface ResolveOriginalsResult {
  /** Rendered PDF page metadata carried through the regular image pipeline. */
  pageImageMeta: FastifyMultipartMeta[];
  /** Text sections injected into the prompt for non-PDF documents. */
  textSections: DocumentSection[];
}

/** Result of converting one original into its manifest and derived pages. */
export interface BuiltDocumentManifest {
  /** Serializable conversion manifest persisted to object storage. */
  json: DocumentManifest;
  /** Rendered and encoded PDF pages awaiting object-storage upload. */
  pageBuffers: EncodedPdfPage[];
}

/** One uploaded original adapted from multipart transport for conversion. */
export interface DocumentConversionPayload {
  /** Original document bytes supplied by the upload. */
  buffer: Buffer;
  /** Object-storage metadata and content hash for the original. */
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
