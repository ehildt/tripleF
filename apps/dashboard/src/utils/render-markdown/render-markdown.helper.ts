import MarkdownIt from 'markdown-it';

import { sanitizeHtml } from '../sanitize-html/sanitize-html.helper';

const markdown = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: true,
});

/** Separate immutable renderer configuration for non-linked text. Link labels
 * and all other Markdown remain formatted, but anchor tags are omitted. */
const markdownWithTextLinks = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: true,
});
markdownWithTextLinks.renderer.rules.link_open = () => '';
markdownWithTextLinks.renderer.rules.link_close = () => '';

interface RenderMarkdownOptions {
  /** Render single-paragraph content without a wrapping block element. */
  inline?: boolean;
  /** Preserve link labels but omit anchors for plain or draggable text. */
  linksAsText?: boolean;
}

/** Max memoized renderMarkdown results (FIFO eviction beyond the cap). */
const CACHE_CAP = 500;

/** Source content → sanitized HTML. Referentially transparent memoization. */
const htmlCache = new Map<string, string>();

/**
 * Shift model-authored heading levels down by two (h1 → h3, …, clamped at
 * h6). Chat prose lives inside responses whose own outline is h2 (response
 * title) and h3 (sub-section titles); raw `#` headings would otherwise
 * render as page-level h1s inside a chat bubble.
 *
 * markdown-it keeps its StateCore type off the package root export; the
 * rule only needs the token stream, so a structural view of it suffices.
 */
function shiftHeadingLevels(state: {
  tokens: { type: string; tag: string }[];
}): void {
  for (const token of state.tokens) {
    if (token.type !== 'heading_open' && token.type !== 'heading_close')
      continue;
    const level = Number.parseInt(token.tag.slice(1), 10);
    if (Number.isNaN(level)) continue;
    token.tag = `h${Math.min(level + 2, 6)}`;
  }
}

for (const renderer of [markdown, markdownWithTextLinks]) {
  renderer.core.ruler.push('shift-heading-levels', shiftHeadingLevels);
}

/**
 * Render a markdown string to sanitized HTML, safe for v-html. Raw HTML in
 * the source is escaped by markdown-it; DOMPurify sanitizes the output.
 * Inline mode renders a single paragraph without its wrapping p element.
 *
 * Memoized by rendering mode and source content: the chat re-renders every
 * message of the active conversation on each remount (conversation switches, route
 * changes), and markdown-it + DOMPurify are the per-mount burst — a repeat
 * render is a Map lookup. FIFO-evicted at CACHE_CAP so a long session can
 * not grow the cache forever.
 */
export function renderMarkdown(
  content: string,
  options: RenderMarkdownOptions = {},
): string {
  if (!content) return '';
  const cacheKey = `${options.inline ? 'inline' : 'block'}:${options.linksAsText ? 'text-links' : 'links'}:${content}`;
  const cached = htmlCache.get(cacheKey);
  if (cached !== undefined) return cached;
  const renderer = options.linksAsText ? markdownWithTextLinks : markdown;
  const rendered = options.inline
    ? renderer.renderInline(content)
    : renderer.render(content);
  const html = sanitizeHtml(rendered);
  if (htmlCache.size >= CACHE_CAP) {
    const oldest = htmlCache.keys().next().value;
    if (oldest !== undefined) htmlCache.delete(oldest);
  }
  htmlCache.set(cacheKey, html);
  return html;
}
