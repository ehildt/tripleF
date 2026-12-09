import type { FastifyMultipartMeta } from '../../../../dtos/harness-job.dto.js';

/** Referenced original metadata retained by session history. */
export type ReferencedDocumentMeta = Pick<
  FastifyMultipartMeta,
  'name' | 'hash'
> &
  Partial<Pick<FastifyMultipartMeta, 'type'>>;

/** Inputs for deterministic referenced/new document merging. */
export interface MergeDocumentMetaParams {
  /** Originals referenced from earlier turns. */
  referenced: ReferencedDocumentMeta[];
  /** Newly supplied originals, whose metadata wins hash collisions. */
  incoming: FastifyMultipartMeta[];
}
