<script setup lang="ts">
/**
 * Shared media renderer for a single video player surface.
 *
 * Renders a native <video> for direct URLs, an <iframe> for embeddable
 * providers, or a fallback external-link anchor for unembeddable URLs.
 */
import { computed } from 'vue';

import type {
  VideoPlayerSurfaceEmits,
  VideoPlayerSurfaceProps,
} from './VideoPlayerSurface.types';

const props = withDefaults(defineProps<VideoPlayerSurfaceProps>(), {
  areProviderControlsEnabled: false,
});

const emit = defineEmits<VideoPlayerSurfaceEmits>();

const playerKey = computed(() => props.remountKey ?? props.videoUrl);

function setPlayerElement(el: unknown): void {
  const target = el instanceof Element ? el : null;
  emit('setPlayerElement', target);
}
</script>

<template>
  <video
    v-if="isDirectVideo"
    :key="playerKey"
    :ref="setPlayerElement"
    :src="videoUrl"
    :controls="areProviderControlsEnabled"
    :tabindex="areProviderControlsEnabled ? 0 : -1"
    draggable="false"
    autoplay
    class="video-player-surface__player"
    :class="{
      'video-player-surface__player--interactive': areProviderControlsEnabled,
    }"
  />
  <iframe
    v-if="!isDirectVideo && !isUnembeddable"
    :key="playerKey"
    :ref="setPlayerElement"
    :src="embedSrc"
    :tabindex="areProviderControlsEnabled ? 0 : -1"
    draggable="false"
    class="video-player-surface__player"
    :class="{
      'video-player-surface__player--interactive': areProviderControlsEnabled,
    }"
    frameborder="0"
    allowfullscreen
    allow="
      accelerometer;
      autoplay;
      clipboard-write;
      encrypted-media;
      gyroscope;
      picture-in-picture;
      compute-pressure *;
    "
  />
  <a
    v-if="!isDirectVideo && isUnembeddable"
    :href="videoUrl"
    target="_blank"
    rel="noopener noreferrer"
    class="video-player-surface__fallback"
  >
    {{ $t('common.watchOnSource') }}
  </a>
</template>

<style scoped>
.video-player-surface__player {
  display: block;
  width: 100%;
  height: 100%;
  border: none;
  pointer-events: none;
}

.video-player-surface__player--interactive {
  pointer-events: auto;
}

.video-player-surface__fallback {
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
</style>
