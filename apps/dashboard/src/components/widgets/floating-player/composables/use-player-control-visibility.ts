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
 * floating player. Launch and explicit media activation enable provider
 * interaction and hide the overlay. Pointer and keyboard focus can expose the
 * custom controls. Leaving active media starts the configured grace period
 * before allowing those controls and their lock-open affordance to appear on
 * the next entry. A visible custom overlay remains for the same delay on exit
 * before it fades out.
 */
export function usePlayerControlVisibility(
  session: PlaybackSession,
  overlayRevealDelayMs: MaybeRefOrGetter<number>,
): PlayerControlVisibility {
  const isPointerInside = ref(false);
  const isPointerOnVideo = ref(false);
  const isFocusInside = ref(false);
  const isOverlayRetainedOutside = ref(false);
  const areProviderControlsEnabled = ref(Boolean(session.launchedVideo.value));
  let providerInteractionDisableTimer: number | undefined;
  let overlayHideTimer: number | undefined;
  let isPointerModality = false;

  function clearProviderInteractionDisableTimer(): void {
    if (providerInteractionDisableTimer !== undefined) {
      window.clearTimeout(providerInteractionDisableTimer);
      providerInteractionDisableTimer = undefined;
    }
  }

  function clearOverlayHideTimer(): void {
    if (overlayHideTimer !== undefined) {
      window.clearTimeout(overlayHideTimer);
      overlayHideTimer = undefined;
    }
  }

  function scheduleOverlayHide(): void {
    clearOverlayHideTimer();
    if (
      isPointerInside.value ||
      isFocusInside.value ||
      areProviderControlsEnabled.value
    ) {
      return;
    }

    overlayHideTimer = window.setTimeout(() => {
      overlayHideTimer = undefined;
      if (
        !isPointerInside.value &&
        !isFocusInside.value &&
        !areProviderControlsEnabled.value
      ) {
        isOverlayRetainedOutside.value = false;
      }
    }, toValue(overlayRevealDelayMs));
  }

  /** Reset pointer state while retaining keyboard focus within the player. */
  function resetPointerInteraction(): void {
    clearProviderInteractionDisableTimer();
    isPointerInside.value = false;
    isPointerOnVideo.value = false;
    areProviderControlsEnabled.value = false;
  }

  /** Full reset on source changes, dock/popup transitions, and unmount. */
  function resetInteraction(enableProviderInteraction = false): void {
    const shouldEnableProviderInteraction =
      enableProviderInteraction || areProviderControlsEnabled.value;
    resetPointerInteraction();
    clearOverlayHideTimer();
    isFocusInside.value = false;
    isOverlayRetainedOutside.value = false;
    areProviderControlsEnabled.value =
      Boolean(session.launchedVideo.value) && shouldEnableProviderInteraction;
  }

  function scheduleProviderInteractionDisable(): void {
    clearProviderInteractionDisableTimer();
    if (!areProviderControlsEnabled.value) return;

    providerInteractionDisableTimer = window.setTimeout(() => {
      providerInteractionDisableTimer = undefined;
      if (!isPointerOnVideo.value) {
        areProviderControlsEnabled.value = false;
        isOverlayRetainedOutside.value = false;
      }
    }, toValue(overlayRevealDelayMs));
  }

  function onPlayerMove(): void {
    clearOverlayHideTimer();
    if (isPointerInside.value) return;
    isPointerInside.value = true;
    // Re-entry during the grace period preserves provider interaction. The
    // computed overlay remains suppressed while that interaction is active.
    clearProviderInteractionDisableTimer();
  }

  function onPlayerLeave(): void {
    const wasOverlayVisible = isOverlayVisible.value;
    isPointerInside.value = false;
    isPointerOnVideo.value = false;
    if (areProviderControlsEnabled.value) {
      scheduleProviderInteractionDisable();
      return;
    }
    if (wasOverlayVisible) {
      isOverlayRetainedOutside.value = true;
      scheduleOverlayHide();
    }
  }

  function onPlayerFocusIn(): void {
    isFocusInside.value = !isPointerModality;
    clearProviderInteractionDisableTimer();
    clearOverlayHideTimer();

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

    const wasOverlayVisible = isOverlayVisible.value;
    isFocusInside.value = false;
    if (!isPointerInside.value) {
      resetPointerInteraction();
      if (wasOverlayVisible) {
        isOverlayRetainedOutside.value = true;
        scheduleOverlayHide();
      }
    }
  }

  function onControlsEnter(): void {
    clearOverlayHideTimer();
    isPointerOnVideo.value = false;
    areProviderControlsEnabled.value = false;
    clearProviderInteractionDisableTimer();
  }

  function onVideoActivate(): void {
    isPointerInside.value = true;
    isPointerOnVideo.value = true;
    clearOverlayHideTimer();
    isOverlayRetainedOutside.value = false;
    clearProviderInteractionDisableTimer();
    areProviderControlsEnabled.value = true;
  }

  const isOverlayVisible = computed(
    () =>
      !areProviderControlsEnabled.value &&
      (isPointerInside.value ||
        isFocusInside.value ||
        isOverlayRetainedOutside.value),
  );

  watch(
    [
      () => session.launchedVideo.value?.videoUrl,
      () => session.dockedInline.value,
    ],
    ([videoUrl], [previousVideoUrl]) => {
      resetInteraction(videoUrl !== previousVideoUrl && videoUrl !== undefined);
    },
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
  };
}
