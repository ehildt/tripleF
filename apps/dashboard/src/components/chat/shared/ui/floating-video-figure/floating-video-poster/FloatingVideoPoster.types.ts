export interface FloatingVideoPosterProps {
  /** Resolved poster source; omit it when the video has no usable poster. */
  posterSrc?: string | null;
  /** Whether the current poster has loaded and can fade into view. */
  isLoaded: boolean;
  /** Localized accessible label for the play button. */
  playLabel: string;
}

export interface FloatingVideoPosterEmits {
  /** The user requested playback of this video. */
  engage: [];
  /** The current poster image finished loading. */
  posterLoad: [];
  /** The current poster image failed and should advance its fallback. */
  posterError: [];
}
