export interface FloatingMediaBarProps {
  /** Raw video title; rendered as sanitized inline Markdown when visible. */
  title?: string;
  /** Source URL opened by the dedicated link action in a new tab. */
  videoUrl?: string;
  /** Optional secondary line shown below the visible title. */
  caption?: string;
  /** Optional long-form description exposed through the info action. */
  description?: string;
  /** Docked inline mode retains media actions but omits window actions. */
  isDocked?: boolean;
  /** Whether free title/bar space can drag the window; docked views disable it. */
  isDraggable?: boolean;
  /** Player opacity in percent (100 = opaque, 66 = translucent toggle state). */
  opacityPercent: number;
  /** Whether the video is already in the playlist. */
  isInPlaylist: boolean;
  /** Accessible label/title of the minimize button. */
  minimizeTitle?: string;
  /** Accessible label/title of the close button. */
  closeTitle?: string;
}

export interface FloatingMediaBarEmits {
  /** Pointer down on free overlay space starts dragging the popup. */
  drag: [event: PointerEvent];
  /** Pointer or keyboard focus entered the app-control region. */
  controlsEnter: [];
  /** Opacity slider input (percent). */
  opacityInput: [percent: number];
  /** Toggle playlist membership of the playing video. */
  togglePlaylist: [];
  /** Dock the popup (playback keeps running). */
  minimize: [];
  /** Stop playback and close the popup. */
  close: [];
}
