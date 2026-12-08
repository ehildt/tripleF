import type { FastifyMultipartMeta } from '../../dtos/harness-job.dto.js';

import { buildFilenames } from './build-filenames.helper.js';

/** Describe resized image attachments in the execute system prompt. */
export function buildImageInventory(
  buffers: Buffer[],
  meta: FastifyMultipartMeta[],
): string {
  if (buffers.length === 0) return '';
  const filenames = buildFilenames(meta);
  return `Image attachment(s): ${filenames || '(attached)'}`;
}
