import type { FastifyMultipartMeta } from '../../../../dtos/harness-job.dto.js';

/** Referenced image metadata retained by session history. */
interface ReferencedImageMeta {
  /** Original image filename. */
  name: string;
  /** Stored content hash. */
  hash: string;
  /** Untrusted historical source normalized by the merge helper. */
  source?: string;
}

/** Inputs for deterministic referenced-image/new-attachment merging. */
export interface MergeImageMetaParams {
  /** Images referenced from earlier turns. */
  referenced: ReferencedImageMeta[];
  /** All newly supplied attachment metadata. */
  incoming: FastifyMultipartMeta[];
}
