import type { FastifyMultipartFilter } from './harness-job.dto.types.js';

export type FastifyMultipartMeta = {
  name: string;
  type: string;
  hash: string;
  variant?: string;
  size?: number;
  source?: 'local' | 'cloud';
  /** Optional canonical 512px content fingerprint used to compare user images with downloaded cloud images. */
  fingerprint?: string;
};

export type FastifyMultipartDataWithFiltersReq = {
  buffers: Array<Buffer>;
  meta: Array<FastifyMultipartMeta>;
  filters: Partial<FastifyMultipartFilter>;
};

/** Serializable parent-request payload stored in BullMQ. Buffers remain in object storage. */
export type HarnessJobPayload = {
  /** Discriminator used by the harness processor to select the parent workflow. */
  kind: 'parent-request';
  /** Originating request identity; never derived from the BullMQ job name. */
  requestId: string;
  /** Object-storage attachment metadata for the original request. */
  meta: Array<FastifyMultipartMeta>;
  /** Original request settings and history required to rebuild parent context. */
  filters: Partial<
    FastifyMultipartFilter & { think: boolean | 'low' | 'medium' | 'high' }
  >;
};
