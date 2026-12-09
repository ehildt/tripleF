import type { VisionTask } from '@triplef/agent/schemas';

import type { FastifyMultipartMeta } from '../../../dtos/harness-job.dto.js';
import type { DocumentSection } from '../../../helpers/documents/document-section.types.js';

import type { ReferencedDocumentMeta } from './helpers/merge-document-meta.helper.types.js';

/** Inputs for resolving all document-owned context for one parent request. */
export interface ResolveDocumentContextParams {
  /** Harness session used to scope stored originals. */
  sessionId?: string;
  /** Conversation containing referenced and new originals. */
  conversationId?: string;
  /** Originating request identity. */
  requestId: string;
  /** Originals referenced from earlier turns. */
  referencedOriginals: ReferencedDocumentMeta[];
  /** New non-image originals supplied with this request. */
  incoming: FastifyMultipartMeta[];
  /** Already attached images, including authoritative referenced PDF pages. */
  attachedImages: FastifyMultipartMeta[];
  /** Optional per-section prompt text limit; full sections remain available for memory. */
  documentTextLimit?: number;
}

/** Document metadata and derived content required by the parent context. */
export interface DocumentContextResult {
  /** Deduplicated originals in referenced-before-new order. */
  originals: FastifyMultipartMeta[];
  /** Fallback PDF pages not already attached by the client. */
  pageImageMeta: FastifyMultipartMeta[];
  /** Complete model/indexing sections retained in the parent context. */
  textSections: DocumentSection[];
  /** Prompt-only sections after applying the requested text limit. */
  promptSections: DocumentSection[];
  /** Typed PDF work deferred to the Vision worker. */
  visionTasks: VisionTask[];
}
