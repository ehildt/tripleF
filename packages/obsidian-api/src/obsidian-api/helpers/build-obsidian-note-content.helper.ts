/** Build a clean body with optional frontmatter tags; the filename supplies Obsidian's inline title. */
export function buildObsidianNoteContent(content: string, tags: string[] = []): string {
  const frontmatter = tags.length
    ? `---\ntags:\n${tags.map((tag) => `  - ${JSON.stringify(tag)}`).join('\n')}\n---\n\n`
    : '';
  const body = content.trim();
  return `${frontmatter}${body ? `${body}\n` : ''}`;
}
