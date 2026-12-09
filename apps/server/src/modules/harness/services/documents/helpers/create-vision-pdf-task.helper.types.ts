import type { FastifyMultipartMeta } from '../../../dtos/harness-job.dto.js';
import type { DocumentManifest } from '../../../helpers/documents/document-manifest.helper.js';

import type { BuildDocumentFileUrl } from './create-document-section.helper.types.js';

/** Inputs for constructing deferred PDF work from stored page references. */
export interface CreateVisionPdfTaskParams {
  /** Harness session used for object storage. */
  readonly sessionId?: string;
  /** Conversation used for object storage. */
  readonly conversationId?: string;
  /** Original PDF metadata. */
  readonly entry: FastifyMultipartMeta;
  /** Converted PDF manifest containing ordered page hashes. */
  readonly manifest: DocumentManifest;
  /** Page hashes explicitly selected by the client. */
  readonly referencedImageHashes: ReadonlySet<string>;
  /** Storage URL construction supplied by the owning service. */
  readonly buildFileUrl: BuildDocumentFileUrl;
}
