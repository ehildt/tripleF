<script setup lang="ts">
/**
 * Embeddable video figure used by every video surface in the chat (video
 * lists, video galleries, hero media). Figures never mount a player
 * themselves: they render a poster, and clicking it launches the video into
 * the app-level floating player (see use-playback-session). While the
 * figure is in view, that player overlays this figure's media box exactly —
 * positioned via CSS alone, never re-parented, so playback continues
 * uninterrupted when it flips between inline, floating popup, and back
 * (scrolling), and it survives tab and conversation switches. Unembeddable
 * URLs degrade to an external link.
 */
import { computed, ref } from 'vue';

import { usePlaybackAnchor } from './composables/use-playback-anchor';
import { useVideoPosterFallback } from './composables/use-video-poster-fallback';
import FloatingVideoPoster from './floating-video-poster/FloatingVideoPoster.vue';
import type { FloatingVideoFigureProps } from './FloatingVideoFigure.types';

const props = withDefaults(
  defineProps<FloatingVideoFigureProps>(),
  // Vue resolves an absent boolean prop to false; the explicit default keeps
  // every figure (video list cards, hero media) dockable unless opted out.
  { dockable: true, title: '', posterUrl: null },
);

const playbackAnchorItem = computed(() => ({
  videoUrl: props.videoUrl,
  title: props.title,
  caption: props.caption,
  description: props.description,
}));

const { setAnchorElement, isLaunchedHere, isUnembeddable, engage } =
  usePlaybackAnchor(playbackAnchorItem, {
    dockCondition: () => props.dockable !== false,
  });

// Poster resolves to the highest-resolution candidate and degrades down the
// chain (maxresdefault → hqdefault → mqdefault) if that image fails to load.
const { currentSrc, onPosterError } = useVideoPosterFallback(
  () => props.posterUrl,
  () => props.videoUrl,
);

// The poster image is hidden (and a pulse skeleton shown) until it has
// actually loaded, so the media box never flashes blank on slow thumbnails.
const isPosterLoaded = ref(false);

function onPosterLoad(): void {
  isPosterLoaded.value = true;
}
</script>

<template>
  <figure
    class="floating-video-figure"
    :class="{ 'floating-video-figure--wide': isWide }"
  >
    <!-- Anchor box: while this figure's video is launched and in view, the
         app-level floating player overlays this box exactly. The box itself
         never hosts a player element. -->
    <div
      :ref="setAnchorElement"
      class="floating-video-figure__media"
      :class="{
        'floating-video-figure__media--playing': isLaunchedHere,
      }"
    >
      <!-- Unembeddable URLs degrade to an external link. -->
      <a
        v-if="isUnembeddable"
        :href="videoUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="floating-video-figure__fallback"
      >
        {{ $t('common.watchOnSource') }}
      </a>

      <!-- Launched but not docked here (just popped out / hidden window):
           the vacated figure keeps the layout. Its poster is grayscaled,
           dimmed and slightly blurred to mark that the video popped out
           into the floating player. -->
      <div
        v-if="!isUnembeddable && isLaunchedHere"
        class="floating-video-figure__placeholder"
      >
        <img
          v-if="posterUrl"
          :src="currentSrc"
          alt=""
          draggable="false"
          class="floating-video-figure__placeholder-image"
          loading="lazy"
          @error="onPosterError"
        />
      </div>

      <FloatingVideoPoster
        v-if="!isUnembeddable && !isLaunchedHere"
        :poster-src="currentSrc"
        :is-loaded="isPosterLoaded"
        :play-label="$t('common.playVideo')"
        @engage="engage"
        @poster-load="onPosterLoad"
        @poster-error="onPosterError"
      />
    </div>
  </figure>
</template>

<style scoped>
/* A <figure> root sidesteps the global .exchange-message :deep(div)
   padding rule (it only targets divs and list elements). */
.floating-video-figure {
  margin: 0;
  width: 100%;
}

/* ---------- media ---------- */

/* The chained selector beats the global .exchange-message :deep(div)
   padding so the player sits flush inside its card. height: 100% lets the
   media fill stretched boxes (gallery rows stretch cards to equal heights);
   aspect-ratio drives the box when the parent height is indefinite. */
.floating-video-figure .floating-video-figure__media {
  position: relative;
  width: 100%;
  height: 100%;
  aspect-ratio: 3 / 2;
  padding: 0;
  background: var(--color-bg-tertiary);
}

/* Launched here: the overlaying floating player provides the surface —
   keep the box's dimensions, drop its own background so nothing flashes at
   the edges of the overlay. */
.floating-video-figure .floating-video-figure__media--playing {
  background: transparent;
}

.floating-video-figure__fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  color: var(--color-accent-primary);
  text-decoration: none;
  font-size: 0.85rem;
  font-weight: 600;
}

/* ---------- placeholder while launched elsewhere ---------- */

/* Chained selectors beat the global .exchange-message div rules (padding,
   div:has(> img) card chrome) — the placeholder must fill its card exactly
   like the docked overlay does, on every video surface. */
.floating-video-figure .floating-video-figure__placeholder {
  display: block;
  position: relative;
  width: 100%;
  height: 100%;
  aspect-ratio: 3 / 2;
  padding: 0;
  border: none;
  background-color: var(--color-bg-tertiary);
  overflow: hidden;
}

/* Popped-out marker: the figure's own poster, grayscaled, dimmed and
   slightly blurred so the vacated slot reads "this video just popped out"
   instead of an empty box or a live-looking thumbnail. */
.floating-video-figure .floating-video-figure__placeholder-image {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  cursor: default;
  filter: grayscale(0.65) brightness(0.55) hue-rotate(0.2turn) sepia(0.5);
  /* The blur would otherwise bleed its soft edge into the figure's own
     border; scale it a touch in so the blurred rim stays inside. */
  transform: scale(1.04);
}

/* Video-list cards opt into 16:9; other consumers retain their layout. */
.floating-video-figure--wide,
.floating-video-figure--wide .floating-video-figure__media,
.floating-video-figure--wide .floating-video-figure__placeholder {
  aspect-ratio: 16 / 9;
}
</style>
