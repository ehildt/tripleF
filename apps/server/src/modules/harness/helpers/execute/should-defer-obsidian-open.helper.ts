/** Open follows an explicitly requested create/update, never precedes it. */
export function shouldDeferObsidianOpen(
  intentTools: readonly string[],
): boolean {
  return intentTools.some(
    (name) => name === 'obsidianCreateNote' || name === 'obsidianUpdateNote',
  );
}
