/** Select the normalized snippet, falling back to truncated article content later. */
export function readFinanceArticleSnippet(
  result: Record<string, unknown>,
): string | undefined {
  if (typeof result.snippet === 'string') return result.snippet;
  if (typeof result.content === 'string') return result.content;
  return undefined;
}
