/** Keep note bodies and revision-bearing inputs out of client activity traces. */
export function summarizeObsidianResult(result: unknown): Record<string, unknown> {
  if (!result || typeof result !== 'object') return {};
  const data = result as Record<string, unknown>;
  return {
    ok: data.ok,
    code: data.code,
    path: data.path,
    resultCount: Array.isArray(data.results) ? data.results.length : undefined,
    created: data.created,
    updated: data.updated,
    deleted: data.deleted,
    opened: data.opened,
    permanent: data.permanent,
  };
}
