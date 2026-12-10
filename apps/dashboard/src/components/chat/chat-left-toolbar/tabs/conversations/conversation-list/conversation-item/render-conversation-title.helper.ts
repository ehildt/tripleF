import DOMPurify from 'dompurify';
import MarkdownIt from 'markdown-it';

const markdown = new MarkdownIt({
  html: true,
  linkify: false,
  breaks: false,
});

// Conversation rows own selection, so Markdown links render as their labels.
markdown.renderer.rules.link_open = () => '';
markdown.renderer.rules.link_close = () => '';

/** Render one title with inline Markdown/HTML formatting and no active content. */
export function renderConversationTitle(title: string): string {
  if (!title) return '';

  return DOMPurify.sanitize(markdown.renderInline(title), {
    ALLOWED_TAGS: ['b', 'strong', 'em', 'i', 'code', 's', 'del'],
    ALLOWED_ATTR: [],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
}
