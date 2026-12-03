import { renderMarkdown } from '@/utils/render-markdown/render-markdown.helper';
import { stripHtml } from '@/utils/strip-html/strip-html.helper';

/** Convert a playlist title to readable plain text without removing emojis. */
export function toReadablePlaylistTitle(title: string): string {
  return stripHtml(renderMarkdown(title, { inline: true, linksAsText: true }));
}
