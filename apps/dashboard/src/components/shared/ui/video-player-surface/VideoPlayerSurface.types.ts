export type PlayerTarget = Element | null;

export interface VideoPlayerSurfaceProps {
  videoUrl: string;
  embedSrc: string;
  isDirectVideo: boolean;
  isUnembeddable: boolean;
  /** Optional key used to force remount when the video source changes. */
  remountKey?: string;
  /** Enable native/provider controls and pointer/keyboard access to the media. */
  areProviderControlsEnabled?: boolean;
}

export interface VideoPlayerSurfaceEmits {
  /** The media element mounted/changed — the pausable-player wiring target. */
  setPlayerElement: [el: PlayerTarget];
}
