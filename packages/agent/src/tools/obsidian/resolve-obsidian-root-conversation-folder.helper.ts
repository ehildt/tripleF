/** Resolve a marked root note's parent folder without inventing a vault root. */
export function resolveObsidianRootConversationFolder(path: string, conversationRoot?: boolean): string | undefined {
  if (conversationRoot !== true) return undefined;
  const separator = path.lastIndexOf('/');
  return separator > 0 ? path.slice(0, separator) : undefined;
}
