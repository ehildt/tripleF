import type { FastifyMultipartMeta } from '../../dtos/harness-job.dto.js';

/** One multipart file converted into aligned binary content and metadata. */
export interface MultipartFilePayload {
  /** File bytes retained only for object-storage upload. */
  buffer: Buffer;
  /** Serializable metadata stored with the queued parent request. */
  meta: FastifyMultipartMeta;
}
