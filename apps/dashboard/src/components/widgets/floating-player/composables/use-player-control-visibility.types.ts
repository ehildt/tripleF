import type { ComputedRef, Ref } from 'vue';

/** Pointer/focus presentation and provider-interaction state for one player. */
export interface PlayerControlVisibility {
  /** Whether the shared title/app-control scrim is currently rendered. */
  isOverlayVisible: ComputedRef<boolean>;
  /** Whether native/provider controls may receive pointer/keyboard interaction. */
  areProviderControlsEnabled: Ref<boolean>;
  /** Reveal app controls on deliberate pointer movement over the player. */
  onPlayerMove: () => void;
  /** Hide pointer controls and start the provider-interaction grace period. */
  onPlayerLeave: () => void;
  /** Reveal app controls when keyboard focus enters the player. */
  onPlayerFocusIn: () => void;
  /** Dismiss focus-driven controls only when focus leaves the whole player. */
  onPlayerFocusOut: (event: FocusEvent) => void;
  /** Hold app controls and cancel pending provider-interaction shutdown. */
  onControlsEnter: () => void;
  /** Enable provider interaction on an explicit media click or tap. */
  onVideoActivate: () => void;
  /** Cut off active provider interaction after the configured reveal delay. */
  onVideoLeave: () => void;
}
