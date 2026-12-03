/** Props for {@link MediaCaptionScrim}. */
export interface MediaCaptionScrimProps {
  /** Root tag: semantic figcaption/header where appropriate, div elsewhere. */
  as?: 'div' | 'figcaption' | 'header';
  /** Anchor edge: `bottom` (default) fades upward; `top` keeps the content
   *  pinned to the media's top corner and fades downward. */
  edge?: 'bottom' | 'top';
}
