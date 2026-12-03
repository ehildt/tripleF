const PLAYLIST_TITLE_TARGET_LENGTH = 150;

/**
 * Shorten a playlist title near 150 characters at the nearest complete word
 * boundary. An oversized first word stays intact, and an ellipsis is added
 * only when content was omitted.
 */
export function truncatePlaylistTitle(text: string): string {
  if (text.length <= PLAYLIST_TITLE_TARGET_LENGTH) return text;

  const trimmedText = text.trim();
  if (trimmedText.length <= PLAYLIST_TITLE_TARGET_LENGTH) return trimmedText;

  const crossingWord = Array.from(
    new Intl.Segmenter(undefined, { granularity: 'word' }).segment(trimmedText),
  ).find(
    (part) =>
      part.isWordLike &&
      part.index + part.segment.length > PLAYLIST_TITLE_TARGET_LENGTH,
  );
  if (!crossingWord) return trimmedText;

  const wordStart = crossingWord.index;
  const wordEnd = wordStart + crossingWord.segment.length;
  if (wordStart === 0 && wordEnd === trimmedText.length) return trimmedText;

  let end: number;
  if (wordStart === 0) {
    end = wordEnd;
  } else if (wordEnd === trimmedText.length) {
    end = wordStart;
  } else {
    const shorterDistance = PLAYLIST_TITLE_TARGET_LENGTH - wordStart;
    const longerDistance = wordEnd - PLAYLIST_TITLE_TARGET_LENGTH;
    end = shorterDistance <= longerDistance ? wordStart : wordEnd;
  }

  return `${trimmedText.slice(0, end).trimEnd()}…`;
}
