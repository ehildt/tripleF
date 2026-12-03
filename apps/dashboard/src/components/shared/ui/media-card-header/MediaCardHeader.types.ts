export interface MediaCardHeaderProps {
  /** Plain or Markdown media title; it is never rendered as a link. */
  title?: string;
  /** Source URL exposed through the dedicated new-tab link action. */
  url?: string;
  /** Render the title as sanitized inline Markdown instead of plain text. */
  markdown?: boolean;
  /** Line clamp for long titles: 1 (single-line ellipsis, default) or 2. */
  clamp?: 1 | 2;
  /** Wrap the title in a tooltip (long titles). Defaults to `false`. */
  tooltip?: boolean;
  /** Remove the header row's padding for flush media overlays. */
  flush?: boolean;
}
