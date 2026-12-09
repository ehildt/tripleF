import type {
  DomainUsage,
  VisionPdfPageResult,
  VisionTask,
} from '@triplef/agent/schemas';

import type { FastifyMultipartMeta } from '../../../dtos/harness-job.dto.js';
import type { DocumentManifest } from '../../../helpers/documents/document-manifest.helper.js';

/** Isolated Vision input for describing and persisting one selected PDF document. */
export interface DescribePdfVisionTaskParams {
  /** Validated pdf-page task containing serializable page references. */
  task: Extract<VisionTask, { operation: 'pdf-page' }>;
  /** Originals available to this request, used to locate the source manifest. */
  documents: FastifyMultipartMeta[];
  /** Harness session used for object storage. */
  sessionId?: string;
  /** Conversation used for object storage. */
  conversationId?: string;
  /** Root request used for logs and manifest persistence. */
  requestId: string;
  /** Vision execution-unit identity used in page logs. */
  unitId: string;
  /** Stable public domain identity used in page logs. */
  domain: 'vision';
  /** Parent-selected vision model. */
  model: string;
  /** Cooperative cancellation from the parent request. */
  abortSignal?: AbortSignal;
  /** Receives usage after each sequential page call. */
  onUsage?: (usage: DomainUsage) => void;
}

/** Successful selected-page descriptions returned to the Vision worker. */
export type DescribePdfVisionTaskResult = VisionPdfPageResult;

/** Internal input for downloading, describing, and persisting missing PDF pages. */
export interface DescribeMissingPagesParams {
  /** Harness session used for object storage. */
  sessionId?: string;
  /** Conversation used for object storage. */
  conversationId?: string;
  /** Root request used for logs and manifest persistence. */
  requestId: string;
  /** Vision execution-unit identity used in page logs. */
  unitId: string;
  /** Stable public domain identity used in page logs. */
  domain: 'vision';
  /** Original document metadata used for persistence. */
  entry: FastifyMultipartMeta;
  /** Existing source manifest. */
  manifest: DocumentManifest;
  /** Parent-selected vision model. */
  model: string;
  /** Zero-based source pages requiring description. */
  missingIndexes: number[];
  /** Cooperative cancellation from the parent request. */
  abortSignal?: AbortSignal;
  /** Receives usage after each sequential page call. */
  onUsage?: (usage: DomainUsage) => void;
}
