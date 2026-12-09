import type { FastifyMultipartMeta } from '../../../dtos/harness-job.dto.js';

/** Inputs for preparing the image-owned portion of one parent context. */
export interface ResolveImageContextParams {
  /** Harness session used to scope object storage. */
  sessionId?: string;
  /** Conversation containing the images. */
  conversationId?: string;
  /** Uploaded, referenced, and newly synthesized page images. */
  imageMeta: FastifyMultipartMeta[];
  /** Effective model selected for the request. */
  model?: string;
  /** Whether the active request registry permits image execution. */
  imageBehaviorEnabled: boolean;
}

/** Downloaded image state and model-facing exclusion information. */
export interface ImageContextResult {
  /** Downloaded image buffers aligned with processed metadata. */
  buffers: Buffer[];
  /** Image metadata with source defaults and content fingerprints. */
  processedMeta: FastifyMultipartMeta[];
  /** Whether images were excluded because execution or model support is unavailable. */
  visionExcluded: boolean;
  /** Optional system notice explaining excluded image work. */
  notice?: string;
}
