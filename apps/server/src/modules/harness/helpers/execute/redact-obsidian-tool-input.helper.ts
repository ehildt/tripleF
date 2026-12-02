/** Keep only display-safe Obsidian operation metadata in socket activity. */
export function redactObsidianToolInput(
  input: unknown,
): Record<string, string> | undefined {
  if (!input || typeof input !== 'object') return undefined;
  const values = input as Record<string, unknown>;
  const redacted: Record<string, string> = {};
  for (const key of [
    'query',
    'path',
    'title',
    'folder',
    'operation',
  ] as const) {
    const value = values[key];
    if (typeof value === 'string' && value.trim()) redacted[key] = value;
  }
  return redacted;
}
