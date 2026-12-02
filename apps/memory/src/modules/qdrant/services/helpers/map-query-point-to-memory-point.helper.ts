/** Partial Qdrant point payload containing only fields consumed by this mapper. */
interface QdrantMemoryPointPayload {
  /** Category label stored in the point payload. */
  category?: unknown;
  /** Tag collection stored in the point payload. */
  tags?: unknown;
}

/** Partial Qdrant scored-point shape accepted from query responses. */
interface QdrantMemoryQueryPoint {
  /** Qdrant point identifier in its wire representation. */
  id: unknown;
  /** Similarity score assigned by the query, when returned. */
  score?: number;
  /** Nullable payload returned by Qdrant for the scored point. */
  payload?: QdrantMemoryPointPayload | null;
}

/** Memory-point projection consumed by query-result callers. */
interface MemoryQueryPoint {
  /** String-normalized Qdrant point identifier. */
  id: string;
  /** Similarity score, defaulting to zero when Qdrant omits it. */
  score: number;
  /** Category label asserted by the existing payload contract. */
  category: string | undefined;
  /** Tag list asserted by the existing payload contract, or an empty list. */
  tags: string[];
}

/** Project a Qdrant query point into the memory-point shape. */
export function mapQueryPointToMemoryPoint(
  point: QdrantMemoryQueryPoint,
): MemoryQueryPoint {
  return {
    id: String(point.id),
    score: point.score ?? 0,
    category: point.payload?.category as string | undefined,
    tags: (point.payload?.tags as string[]) ?? [],
  };
}
