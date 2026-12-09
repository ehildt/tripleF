import type { FastifyMultipartMeta } from '../../../../dtos/harness-job.dto.js';

import type { MergeImageMetaParams } from './merge-image-meta.helper.types.js';

/** Merge referenced images with new attachments once, preserving first-seen order. */
export function mergeImageMeta(
  params: MergeImageMetaParams,
): FastifyMultipartMeta[] {
  const seen = new Set<string>();
  const result: FastifyMultipartMeta[] = [];

  for (const entry of params.referenced) {
    if (seen.has(entry.hash)) continue;
    seen.add(entry.hash);
    result.push({
      name: entry.name,
      type: 'image/*',
      hash: entry.hash,
      source: entry.source === 'cloud' ? 'cloud' : 'local',
    });
  }

  for (const entry of params.incoming) {
    if (seen.has(entry.hash)) continue;
    seen.add(entry.hash);
    result.push(entry);
  }

  return result;
}
