/** Flat media facts accepted by a launchable video figure. */
export interface FloatingVideoFigureProps {
  /** Source URL used for playback, posters, and anchor identity. */
  videoUrl: string;
  /** Raw Markdown-capable title retained by the launched player. */
  title?: string;
  /** Optional secondary line retained by the launched player. */
  caption?: string;
  /** Optional long-form description retained by the launched player. */
  description?: string;
  /** Preferred poster; provider-specific fallbacks resolve when it fails. */
  posterUrl?: string | null;
  /** Use the 16:9 video-list variant instead of the default 3:2 media. */
  isWide?: boolean;
  /**
   * When false, the floating player never docks to this figure (for example,
   * a carousel side slide) and stays floating until the figure is dockable.
   */
  dockable?: boolean;
}
