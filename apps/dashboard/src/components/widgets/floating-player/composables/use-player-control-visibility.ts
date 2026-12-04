import {
  computed,
  type MaybeRefOrGetter,
  onMounted,
  onUnmounted,
  ref,
  toValue,
  watch,
} from 'vue';

import type { PlaybackSession } from '@/composables/create-playback-session/create-playback-session';

import type { PlayerControlVisibility } from './use-player-control-visibility.types';

/**
 * Coordinate the app overlay and native/provider controls for the single
 * floating player. Pointer and keyboard focus independently keep our overlay
 * available. A second explicit click/tap on the video enables provider
 * interaction; entering app controls disables it immediately.
 */
export function usePlayerControlVisibility(
  session: PlaybackSession,
  overlayRevealDelayMs: MaybeRefOrGetter<number>,
): PlayerControlVisibility {
  const isPointerInside = ref(false);
  const isPointerOnVideo = ref(false);
  const isFocusInside = ref(false);
  const areProviderControlsEnabled = ref(false);
  let providerInteractionDisableTimer: number | undefined;
  let isPointerModality = false;

  function clearProviderInteractionDisableTimer(): void {
    if (providerInteractionDisableTimer !== undefined) {
      window.clearTimeout(providerInteractionDisableTimer);
      providerInteractionDisableTimer = undefined;
    }
  }

  /** Reset pointer state while retaining keyboard focus within the player. */
  function resetPointerInteraction(): void {
    clearProviderInteractionDisableTimer();
    isPointerInside.value = false;
    isPointerOnVideo.value = false;
    areProviderControlsEnabled.value = false;
  }

  /** Full reset on source changes, dock/popup transitions, and unmount. */
  function resetInteraction(): void {
    resetPointerInteraction();
    isFocusInside.value = false;
  }

  function scheduleProviderInteractionDisable(): void {
    clearProviderInteractionDisableTimer();
    if (!areProviderControlsEnabled.value) return;

    providerInteractionDisableTimer = window.setTimeout(() => {
      providerInteractionDisableTimer = undefined;
      if (!isPointerOnVideo.value) {
        areProviderControlsEnabled.value = false;
      }
    }, toValue(overlayRevealDelayMs));
  }

  function onPlayerMove(): void {
    if (isPointerInside.value) return;
    isPointerInside.value = true;
    // Re-entry during the grace period preserves provider interaction. The
    // computed overlay remains suppressed while that interaction is active.
    clearProviderInteractionDisableTimer();
  }

  function onPlayerLeave(): void {
    isPointerInside.value = false;
    isPointerOnVideo.value = false;
    scheduleProviderInteractionDisable();
  }

  function onPlayerFocusIn(): void {
    isFocusInside.value = !isPointerModality;
    clearProviderInteractionDisableTimer();

    // Clicking an active iframe can focus its host element. That is pointer
    // interaction, not a request to reveal the app controls.
    if (isPointerModality) return;
    areProviderControlsEnabled.value = false;
  }

  function onPlayerFocusOut(event: FocusEvent): void {
    const player = event.currentTarget;
    const nextFocus = event.relatedTarget;
    if (
      player instanceof Node &&
      nextFocus instanceof Node &&
      player.contains(nextFocus)
    ) {
      return;
    }

    isFocusInside.value = false;
    if (!isPointerInside.value) resetPointerInteraction();
  }

  function onControlsEnter(): void {
    isPointerOnVideo.value = false;
    areProviderControlsEnabled.value = false;
    clearProviderInteractionDisableTimer();
  }

  function onVideoActivate(): void {
    isPointerInside.value = true;
    isPointerOnVideo.value = true;
    clearProviderInteractionDisableTimer();
    areProviderControlsEnabled.value = true;
  }

  function onVideoLeave(): void {
    isPointerOnVideo.value = false;
    scheduleProviderInteractionDisable();
  }

  const isOverlayVisible = computed(
    () =>
      !areProviderControlsEnabled.value &&
      (isPointerInside.value || isFocusInside.value),
  );

  watch(
    [
      () => session.launchedVideo.value?.videoUrl,
      () => session.dockedInline.value,
    ],
    resetInteraction,
  );

  function onWindowPointerDown(): void {
    isPointerModality = true;
    isFocusInside.value = false;
  }

  function onWindowKeyDown(): void {
    isPointerModality = false;
  }

  // Focus follows the latest input modality. Capture on the document so a
  // pointer click that focuses media does not masquerade as keyboard focus.
  onMounted(() => {
    window.addEventListener('pointerdown', onWindowPointerDown, true);
    window.addEventListener('keydown', onWindowKeyDown, true);
  });

  onUnmounted(() => {
    window.removeEventListener('pointerdown', onWindowPointerDown, true);
    window.removeEventListener('keydown', onWindowKeyDown, true);
    resetInteraction();
  });

  return {
    isOverlayVisible,
    areProviderControlsEnabled,
    onPlayerMove,
    onPlayerLeave,
    onPlayerFocusIn,
    onPlayerFocusOut,
    onControlsEnter,
    onVideoActivate,
    onVideoLeave,
  };
}
