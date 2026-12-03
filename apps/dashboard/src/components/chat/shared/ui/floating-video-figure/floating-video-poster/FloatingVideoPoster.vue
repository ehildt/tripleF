<script setup lang="ts">
import type {
  FloatingVideoPosterEmits,
  FloatingVideoPosterProps,
} from './FloatingVideoPoster.types';

defineProps<FloatingVideoPosterProps>();

const emit = defineEmits<FloatingVideoPosterEmits>();
</script>

<template>
  <button
    type="button"
    draggable="false"
    class="floating-video-poster"
    :aria-label="playLabel"
    @click="emit('engage')"
  >
    <!-- Pulse skeleton while the poster is still fetching. -->
    <span
      v-if="!isLoaded"
      class="floating-video-poster__skeleton"
      aria-hidden="true"
    />
    <img
      v-if="posterSrc"
      :src="posterSrc"
      alt=""
      draggable="false"
      class="floating-video-poster__image"
      :class="{ 'floating-video-poster__image--loaded': isLoaded }"
      loading="lazy"
      @load="emit('posterLoad')"
      @error="emit('posterError')"
    />
    <span class="floating-video-poster__play" aria-hidden="true">▶</span>
  </button>
</template>

<style scoped>
.floating-video-poster {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  width: 100%;
  border: none;
  background: transparent;
  cursor: pointer;
  overflow: hidden;
}

.floating-video-poster__image {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: fill;
  opacity: 0;
  transition: opacity 0.2s ease;
}

/* Fade the poster in only once it has actually loaded — before that the
   skeleton below carries the media box so nothing blank flashes. */
.floating-video-poster__image--loaded {
  opacity: 1;
}

.floating-video-poster__skeleton {
  position: absolute;
  inset: 0;
  background-color: var(--color-bg-tertiary);
  animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
}

.floating-video-poster__play {
  position: relative;
  z-index: 1;
  display: grid;
  place-items: center;
  width: 3rem;
  height: 3rem;
  border: none;
  background-color: color-mix(in srgb, black 60%, transparent);
  color: white;
  font-size: 1.1rem;
  transition:
    transform 0.15s ease,
    background-color 0.15s ease,
    opacity 0.15s ease,
    backdrop-filter 0.15s ease;
}

.floating-video-poster:hover .floating-video-poster__play {
  transform: scale(1.1);
  /* Glassy frosted effect instead of a solid fill: translucent accent tint
     with a backdrop blur and no border. */
  opacity: 0.9;
  background-color: color-mix(
    in srgb,
    var(--color-accent-primary) 28%,
    transparent
  );
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}
</style>
