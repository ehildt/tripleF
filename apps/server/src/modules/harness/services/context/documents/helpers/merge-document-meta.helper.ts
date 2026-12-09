import type { FastifyMultipartMeta } from '../../../../dtos/harness-job.dto.js';
import { mapReferencedDocument } from '../../../helpers/map-referenced-document.helper.js';

import type { MergeDocumentMetaParams } from './merge-document-meta.helper.types.js';

/** Merge referenced and new originals once, preserving incoming precedence and stable order. */
export function mergeDocumentMeta(
  params: MergeDocumentMetaParams,
): FastifyMultipartMeta[] {
  const uniqueIncoming = new Map<string, FastifyMultipartMeta>();
  for (const entry of params.incoming) {
    if (!uniqueIncoming.has(entry.hash)) uniqueIncoming.set(entry.hash, entry);
  }

  const seen = new Set(uniqueIncoming.keys());
  const merged: FastifyMultipartMeta[] = [];
  for (const entry of params.referenced) {
    if (seen.has(entry.hash)) continue;
    seen.add(entry.hash);
    merged.push(mapReferencedDocument(entry));
  }

  return [...merged, ...uniqueIncoming.values()];
}
