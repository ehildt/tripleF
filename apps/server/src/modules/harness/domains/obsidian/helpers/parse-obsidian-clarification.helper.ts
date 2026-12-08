/** Accept only an explicit, bounded no-write clarification from curation. */
export function parseObsidianClarification(
  text: string,
  toolResultCount: number,
): string | undefined {
  if (toolResultCount > 0) return undefined;
  const match = /^CLARIFY:\s*([\s\S]+)$/.exec(text.trim());
  return match?.[1].trim().slice(0, 2000) || undefined;
}
