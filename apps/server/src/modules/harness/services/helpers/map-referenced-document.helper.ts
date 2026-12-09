import type { FastifyMultipartMeta } from '../../dtos/harness-job.dto.js';

/** Project a referenced document into the meta shape. */
export function mapReferencedDocument(entry: {
  name: string;
  hash: string;
  type?: string;
}): FastifyMultipartMeta {
  return {
    name: entry.name,
    type: entry.type ?? '',
    hash: entry.hash,
  };
}
