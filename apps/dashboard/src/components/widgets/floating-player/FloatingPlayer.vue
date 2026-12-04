<script setup lang="ts">
/**
 * The single mounted player for the whole app, launched from any video
 * surface or playlist row. Never moves in the DOM — it only changes CSS
 * positioning: docked inline over the visible source figure, floating as a
 * draggable/resizable popup when no figure is in view, or hidden (visibility,
 * so playback never suspends) when dismissed or suppressed by settings.
 *
 * Both modes share the same top overlay. Deliberate pointer movement reveals
 * app controls; a second explicit click/tap on the media enables provider
 * interaction. The iframe/video is never remounted for that transition.
 */
import { computed, ref } from 'vue';

import FloatingMediaBar from '@/components/shared/ui/floating-media-bar/FloatingMediaBar.vue';
import FloatingPopout from '@/components/shared/ui/floating-popout/FloatingPopout.vue';
import VideoPlayerSurface from '@/components/shared/ui/video-player-surface/VideoPlayerSurface.vue';
import { usePlaylistToggle } from '@/composables/use-playlist-toggle/use-playlist-toggle';

import { useFloatingPlayerHost } from './composables/use-floating-player-host';
import { usePlayerControlVisibility } from './composables/use-player-control-visibility';
import type { FloatingPlayerProps } from './FloatingPlayer.types';

const props = withDefaults(defineProps<FloatingPlayerProps>(), {
  overlayRevealDelayMs: 500,
});

const {
  launchedVideo,
  dockedInline,
  playerStyle,
  windowHidden,
  embedSrc,
  opacityPercent,
  forwardDockedWheel,
  geometry,
  pausablePlayer,
} = useFloatingPlayerHost(props.session);

const {
  isOverlayVisible,
  areProviderControlsEnabled,
  onPlayerMove,
  onPlayerLeave,
  onPlayerFocusIn,
  onPlayerFocusOut,
  onControlsEnter,
  onVideoActivate,
  onVideoLeave,
} = usePlayerControlVisibility(props.session, () => props.overlayRevealDelayMs);

// The delegation objects carry the popup geometry and player wiring; the
// consumer picks members off the source instances without renaming them.
const { startDrag, startResize, setOpacity } = geometry;
const { isDirectVideo, isUnembeddable, setPlayerElement } = pausablePlayer;

const canDragFromMedia = computed(
  () =>
    !dockedInline.value &&
    !areProviderControlsEnabled.value &&
    !isUnembeddable.value,
);

let didDragMedia = false;
const isMediaDragging = ref(false);

function onMediaRegionPointerDown(event: PointerEvent): void {
  if (event.button !== 0 || !event.isPrimary) return;
  didDragMedia = false;
  isMediaDragging.value = false;
  if (!canDragFromMedia.value) return;
  startDrag(event, () => {
    didDragMedia = true;
    isMediaDragging.value = true;
  });
}

function onMediaRegionPointerEnd(): void {
  isMediaDragging.value = false;
}

function onMediaRegionActivate(): void {
  isMediaDragging.value = false;
  if (didDragMedia) {
    didDragMedia = false;
    return;
  }
  if (!isUnembeddable.value) onVideoActivate();
}

function onMediaRegionLeave(): void {
  if (!isUnembeddable.value) onVideoLeave();
}

function onPlayerWheel(event: WheelEvent): void {
  if (isOverlayVisible.value) forwardDockedWheel(event);
}

const { isInPlaylist, togglePlaylistVideo } = usePlaylistToggle(launchedVideo);
</script>

<template>
  <!-- playerStyle combines popup geometry or the docked anchor rect and clip;
       hidden suppresses the window via visibility without pausing playback. -->
  <FloatingPopout
    v-if="launchedVideo"
    class="floating-player"
    :class="{ 'floating-player--hidden': windowHidden }"
    :style="playerStyle"
    :docked="dockedInline"
    data-floating-player
    @pointermove="onPlayerMove"
    @pointerleave="onPlayerLeave"
    @focusin="onPlayerFocusIn"
    @focusout="onPlayerFocusOut"
    @wheel="onPlayerWheel"
    @resize="startResize"
  >
    <div
      class="floating-player__media-region"
      :class="{
        'floating-player__media-region--activatable':
          !areProviderControlsEnabled && !isUnembeddable,
        'floating-player__media-region--draggable': canDragFromMedia,
        'floating-player__media-region--dragging':
          canDragFromMedia && isMediaDragging,
      }"
      @pointerdown="onMediaRegionPointerDown"
      @pointerup="onMediaRegionPointerEnd"
      @pointercancel="onMediaRegionPointerEnd"
      @click="onMediaRegionActivate"
      @pointerleave="onMediaRegionLeave"
    >
      <!-- Keyed by URL so swapping the launched video remounts the player and
           the pause wiring re-attaches to the fresh element. Interaction
           changes do not affect the key or source. -->
      <VideoPlayerSurface
        :video-url="launchedVideo.videoUrl"
        :embed-src="embedSrc"
        :is-direct-video="isDirectVideo"
        :is-unembeddable="isUnembeddable"
        :are-provider-controls-enabled="areProviderControlsEnabled"
        :remount-key="launchedVideo.videoUrl"
        class="floating-player__player"
        @set-player-element="setPlayerElement"
      />
    </div>

    <Transition name="floating-player-controls">
      <FloatingMediaBar
        v-if="isOverlayVisible"
        :title="launchedVideo.title"
        :video-url="launchedVideo.videoUrl"
        :caption="launchedVideo.caption"
        :description="launchedVideo.description"
        :is-docked="dockedInline"
        :is-draggable="!dockedInline"
        :opacity-percent="opacityPercent"
        :is-in-playlist="isInPlaylist"
        :minimize-title="$t('common.minimizeVideo')"
        :close-title="$t('common.stopVideo')"
        @controls-enter="onControlsEnter"
        @drag="startDrag"
        @opacity-input="setOpacity"
        @toggle-playlist="togglePlaylistVideo"
        @minimize="session.dockPlayback"
        @close="session.stopPlayback"
      />
    </Transition>
  </FloatingPopout>
</template>

<style scoped>
/* Hidden window modes (dismissed off-screen / playlist background mode):
   the player keeps running, only the window is suppressed — visibility
   (not display) so playback is never suspended. */
.floating-player--hidden {
  visibility: hidden;
  pointer-events: none;
}

/* Persistent pointer boundary for both locked and active provider states. */
.floating-player__media-region {
  position: relative;
  display: flex;
  flex: 1;
  min-width: 0;
  min-height: 0;
  width: 100%;
  height: 100%;
}

.floating-player__media-region--activatable {
  cursor: pointer;
}

.floating-player__media-region--draggable {
  touch-action: none;
  user-select: none;
}

.floating-player__media-region--dragging {
  cursor: grabbing;
}

/* Fill the media box in both the docked overlay and the popup slot. */
.floating-player__player {
  display: block;
  flex: 1;
  min-width: 0;
  min-height: 0;
  width: 100%;
  height: 100%;
}

/* Only our title/app-control overlay is animated; provider-owned chrome
   retains the browser/provider's own transition behavior. */
.floating-player-controls-enter-active,
.floating-player-controls-leave-active {
  transition: opacity 160ms ease;
}

.floating-player-controls-enter-from,
.floating-player-controls-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .floating-player-controls-enter-active,
  .floating-player-controls-leave-active {
    transition: none;
  }
}

.floating-player :deep(.video-player-surface__fallback) {
  position: absolute;
  inset: 0;
}
</style>
