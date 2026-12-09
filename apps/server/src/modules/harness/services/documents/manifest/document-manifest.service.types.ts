import type { DocumentManifest } from '../../../helpers/documents/document-manifest.helper.js';
import type { EncodedPdfPage } from '../../../helpers/documents/re-encode-pdf-pages.helper.js';

/** Result of converting one original into its manifest and derived artifacts. */
export interface BuiltDocumentManifest {
  /** Serializable conversion manifest persisted to object storage. */
  json: DocumentManifest;
  /** Rendered and encoded PDF pages awaiting object-storage upload. */
  pageBuffers: EncodedPdfPage[];
}
