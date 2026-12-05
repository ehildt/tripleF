import type { PlaybackSession } from '@/composables/create-playback-session/create-playback-session';

export interface FloatingPlayerProps {
  /** The app-level playback session — the player's single source of data. */
  session: PlaybackSession;
  /** Delay before leaving active media restores app controls and click activation. */
  overlayRevealDelayMs?: number;
}
