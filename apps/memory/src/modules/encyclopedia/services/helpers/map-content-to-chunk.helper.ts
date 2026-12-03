import type { EncyclopediaSourceDocument } from '@triplef/agent/schemas';

import { deterministicPointId } from '../../../vector-database/helpers/deterministic-point-id.helper.js';
import type { EncyclopediaChunkPoint } from '../../../vector-database/models/encyclopedia-chunk.model.js';

type StoredEncyclopediaSourceDocument = EncyclopediaSourceDocument & {
  url: string;
};

/** Assemble one encyclopedia chunk point from a document chunk. */
export function mapContentToChunk(
  content: string,
  index: number,
  vectors: number[][],
  doc: StoredEncyclopediaSourceDocument,
  domain: string,
  fetchedAt: string,
  contentHash: string,
  chunkCount: number,
  partitionScope: string,
): EncyclopediaChunkPoint {
  return {
    id: deterministicPointId(`${doc.url}|${contentHash}|${index}`),
    vector: vectors[index],
    content,
    url: doc.url,
    domain,
    title: doc.title,
    fetchedAt,
    contentHash,
    chunkIndex: index,
    chunkCount,
    partitionScope,
    sourceType: 'content' as const,
    mimeType: doc.mimeType,
    sizeBytes: doc.sizeBytes,
    originalHash: doc.originalHash,
  };
}
