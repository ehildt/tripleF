/**
 * Treat explicit null optional turn-level taxonomy labels as omitted.
 * Per-fact metadata remains strict and is deliberately not normalized here.
 */
export function normalizeExtractionMetadata(parsed: unknown): unknown {
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed))
    return parsed;

  const candidate = { ...(parsed as Record<string, unknown>) };
  if (candidate.category === null) delete candidate.category;
  if (candidate.community === null) delete candidate.community;
  return candidate;
}
