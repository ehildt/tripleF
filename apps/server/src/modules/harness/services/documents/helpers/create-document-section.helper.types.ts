import type { FastifyMultipartMeta } from '../../../dtos/harness-job.dto.js';

/** Build an object-storage API path without exposing the storage service. */
export type BuildDocumentFileUrl = (
  sessionId: string | undefined,
  conversationId: string | undefined,
  hash: string,
) => string;

/** Inputs for constructing one model-facing document section. */
export interface CreateDocumentSectionParams {
  /** Harness session used for object storage. */
  readonly sessionId?: string;
  /** Conversation used for object storage. */
  readonly conversationId?: string;
  /** Original document metadata. */
  readonly entry: FastifyMultipartMeta;
  /** Extracted or enriched document content. */
  readonly text: string;
  /** Storage URL construction supplied by the owning service. */
  readonly buildFileUrl: BuildDocumentFileUrl;
}
