<script setup lang="ts">
/**
 * Standalone floating popup window for any media surface. The component owns
 * only the window frame, media slot, and eight-direction resize grid. Video
 * titles and controls live inside the media slot so the same on-video scrim
 * can be shared by floating and docked playback without a separate header.
 *
 * Position, size, opacity, and visibility come from the consumer through
 * normal attribute inheritance (`style` / `class`) on the root.
 */
import ResizeHandleGrid from '@/components/shared/ui/resize-handle-grid/ResizeHandleGrid.vue';
import type { ResizeDirection } from '@/types/resize-direction.model';

import type {
  FloatingPopoutEmits,
  FloatingPopoutProps,
} from './FloatingPopout.types';

withDefaults(defineProps<FloatingPopoutProps>(), { docked: false });

const emit = defineEmits<FloatingPopoutEmits>();

function handleResize(direction: ResizeDirection, event: PointerEvent) {
  emit('resize', direction, event);
}
</script>

<template>
  <div
    class="floating-popout"
    :class="{ 'floating-popout--docked': docked }"
    data-floating-popout
  >
    <div class="floating-popout__media">
      <slot />
    </div>

    <ResizeHandleGrid v-if="!docked" @resize="handleResize" />
  </div>
</template>

<style scoped>
.floating-popout {
  position: fixed;
  z-index: 1000;
  display: flex;
  flex-direction: column;
  /* Default open size: 480px wide → media 480×270 (16:9), matching
     YouTube's recommended control-enabled player size. */
  width: 30rem;
  max-width: calc(100vw - 2rem);
  border: 1px solid
    color-mix(in srgb, var(--color-accent-border) 45%, transparent);
  background: color-mix(in srgb, var(--color-bg-elevated) 55%, transparent);
  backdrop-filter: blur(16px) saturate(1.5);
  -webkit-backdrop-filter: blur(16px) saturate(1.5);
  box-shadow:
    0 0.5rem 2rem color-mix(in srgb, black 45%, transparent),
    0 0 0.5rem color-mix(in srgb, var(--color-accent-glow) 25%, transparent),
    inset 0 0 0 1px color-mix(in srgb, white 6%, transparent);
  transition: border-color 0.2s ease;
  overflow: visible;
}

.floating-popout:hover {
  border-color: var(--color-accent-border);
}

/* Docked/bare: the window sits inline over its source — no frame or resize
   handles; size/position come from the consumer's root style. */
.floating-popout--docked {
  width: auto;
  max-width: none;
  border: none;
  background: var(--color-bg-tertiary);
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  box-shadow: none;
}

.floating-popout--docked .floating-popout__media {
  aspect-ratio: auto;
}

.floating-popout__media {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  aspect-ratio: 16 / 9;
  background: color-mix(in srgb, var(--color-bg-tertiary) 60%, transparent);
  overflow: hidden;
}

/* Any media surface slotted in fills the media box; consumers can override
   with their own class. Absolutely positioned overlays ignore the flex rule. */
.floating-popout__media :slotted(*) {
  flex: 1;
  min-width: 0;
  min-height: 0;
}
</style>
