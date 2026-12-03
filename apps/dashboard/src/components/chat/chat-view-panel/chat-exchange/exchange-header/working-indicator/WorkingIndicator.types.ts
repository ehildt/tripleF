/** Appearance controls for the animated working indicator. */
export interface WorkingIndicatorProps {
  /** Width and height in pixels when numeric, or a CSS length such as `1rem`. */
  size?: number | string;
  /** SVG fill color; defaults to `currentColor` so the indicator can inherit it. */
  color?: string;
}
