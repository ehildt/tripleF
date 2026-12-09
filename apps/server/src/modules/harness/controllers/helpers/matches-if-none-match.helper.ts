/** Match If-None-Match using RFC 9110 weak comparison for a strong catalog ETag. */
export function matchesIfNoneMatch(
  header: string | undefined,
  etag: string,
): boolean {
  if (!header) return false;
  if (header.trim() === '*') return true;

  const opaqueEtag = etag.replace(/^W\//, '');
  return header
    .split(',')
    .some((candidate) => candidate.trim().replace(/^W\//, '') === opaqueEtag);
}
