const PROVIDER_SLUGS = new Set(['serper', 'brightData']);
const COMMON_SUBDOMAINS = new Set(['news', 'blog', 'amp', 'm', 'www']);

/** Derive an article source from an explicit publisher or its result URL. */
export function deriveArticleSourceName(
  url: string,
  rawSource?: string,
): string {
  if (rawSource && !PROVIDER_SLUGS.has(rawSource.toLowerCase()))
    return rawSource;

  try {
    const hostname = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
    const parts = hostname.split('.');
    if (parts.length >= 3 && COMMON_SUBDOMAINS.has(parts[0])) return parts[1];
    return parts[0] || hostname;
  } catch {
    return rawSource || '';
  }
}
