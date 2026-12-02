/** Map upstream HTTP failures to stable, non-sensitive tool error codes. */
export function resolveObsidianStatusError(
  status: number,
  conflictCode: 'already_exists' | 'revision_conflict',
):
  'invalid_input' | 'unauthorized' | 'forbidden' | 'not_found' | 'already_exists' | 'revision_conflict' | 'http_error' {
  if (status === 400) return 'invalid_input';
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not_found';
  if (status === 409 || status === 412) return conflictCode;
  return 'http_error';
}
