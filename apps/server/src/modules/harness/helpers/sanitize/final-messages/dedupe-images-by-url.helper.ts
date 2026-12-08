/** Preserve the first image candidate for each exact image URL. */
export function dedupeImagesByUrl<T extends { imageUrl: string }>(
  images: readonly T[],
): T[] {
  const seen = new Set<string>();
  return images.filter((item) => {
    if (seen.has(item.imageUrl)) return false;
    seen.add(item.imageUrl);
    return true;
  });
}
