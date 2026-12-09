import type { MediaImageSearchItem } from './summarize-media-image-search.helper.types.js';

/** Summarize image results with bounded URLs and unique source names. */
export function summarizeMediaImageSearch(
  data: unknown,
): Record<string, unknown> {
  const results = (data as { results?: MediaImageSearchItem[] }).results;
  if (!Array.isArray(results)) return {};
  return {
    resultCount: results.length,
    imageUrls: results
      .slice(0, 6)
      .map((result) => result.imageUrl)
      .filter(
        (url): url is string => typeof url === 'string' && url.length > 0,
      ),
    sources: [
      ...new Set(
        results
          .map((result) => result.source)
          .filter((source): source is string => Boolean(source)),
      ),
    ],
  };
}
