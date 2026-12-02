/** Encode each vault path segment without encoding the real `/` separators. */
export function encodeObsidianPath(path: string): string {
  return path.split('/').map(encodeURIComponent).join('/');
}
