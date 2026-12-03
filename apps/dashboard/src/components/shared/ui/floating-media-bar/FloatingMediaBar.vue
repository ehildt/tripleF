<script setup lang="ts">
/**
 * Temporary on-video chrome shared by docked players and floating popouts.
 * The top scrim presents the Markdown-formatted title and caption alongside
 * the app controls. Window actions are omitted while the player is docked
 * inline; playlist and description actions remain available.
 */
import { Info, Minus, MirrorRectangular, X } from '@lucide/vue';

import IconButton from '@/components/shared/ui/icon-button/IconButton.vue';
import MediaCaptionScrim from '@/components/shared/ui/media-caption-scrim/MediaCaptionScrim.vue';
import MediaCardHeader from '@/components/shared/ui/media-card-header/MediaCardHeader.vue';
import PlaylistToggleButton from '@/components/shared/ui/playlist-toggle-button/PlaylistToggleButton.vue';

import MotionIcon from '../motion-icon/MotionIcon.vue';
import Tooltip from '../tooltip/Tooltip.vue';
import type {
  FloatingMediaBarEmits,
  FloatingMediaBarProps,
} from './FloatingMediaBar.types';

const props = withDefaults(defineProps<FloatingMediaBarProps>(), {
  title: '',
  isDocked: false,
  isDraggable: true,
  minimizeTitle: 'Minimize',
  closeTitle: 'Close video',
});

const emit = defineEmits<FloatingMediaBarEmits>();

/** The mirror-rectangular icon toggles between opaque and translucent. */
function toggleOpacity() {
  emit('opacityInput', props.opacityPercent >= 100 ? 66 : 100);
}

/** Start dragging only from non-interactive overlay space in popup mode. */
function onBarPointerDown(event: PointerEvent): void {
  if (!props.isDraggable) return;
  if (
    event.target instanceof Element &&
    event.target.closest('a, button, input, select, textarea')
  ) {
    return;
  }
  emit('drag', event);
}
</script>

<template>
  <MediaCaptionScrim
    as="header"
    edge="top"
    class="floating-media-bar"
    :class="{ 'floating-media-bar--draggable': isDraggable }"
    @pointerenter="emit('controlsEnter')"
    @focusin="emit('controlsEnter')"
    @pointerdown="onBarPointerDown"
  >
    <MediaCardHeader
      v-if="title || videoUrl"
      class="floating-media-bar__title"
      :title="title"
      :url="videoUrl"
      tooltip
      flush
      markdown
    />

    <span class="floating-media-bar__controls">
      <IconButton
        v-if="description"
        :title="title"
        :aria-label="$t('common.moreInfo')"
        size="lg"
        @pointerdown.stop
      >
        <Info class="floating-media-bar__info-icon" />
        <template #tooltip-content>
          <span class="floating-media-bar__description">{{ description }}</span>
        </template>
      </IconButton>

      <Tooltip
        v-if="!isDocked"
        :text="$t('common.opacity', { percent: opacityPercent })"
      >
        <button
          type="button"
          class="floating-media-bar__opacity-toggle"
          :class="{
            'floating-media-bar__opacity-toggle--translucent':
              opacityPercent < 100,
          }"
          :aria-label="$t('common.popupOpacity', { percent: opacityPercent })"
          @pointerdown.stop
          @click.stop="toggleOpacity"
        >
          <MotionIcon>
            <MirrorRectangular class="floating-media-bar__opacity-icon" />
          </MotionIcon>
        </button>
      </Tooltip>

      <PlaylistToggleButton
        :active="isInPlaylist"
        @toggle="emit('togglePlaylist')"
      />

      <Tooltip v-if="!isDocked" :text="minimizeTitle">
        <button
          type="button"
          class="floating-media-bar__minimize"
          :aria-label="minimizeTitle"
          @pointerdown.stop
          @click.stop="emit('minimize')"
        >
          <MotionIcon>
            <Minus class="floating-media-bar__minimize-icon" />
          </MotionIcon>
        </button>
      </Tooltip>

      <Tooltip v-if="!isDocked" :text="closeTitle">
        <button
          type="button"
          class="floating-media-bar__close"
          :aria-label="closeTitle"
          @pointerdown.stop
          @click.stop="emit('close')"
        >
          <MotionIcon>
            <X class="floating-media-bar__close-icon" />
          </MotionIcon>
        </button>
      </Tooltip>
    </span>

    <Tooltip
      v-if="caption"
      :text="caption"
      max-width="280px"
      only-when-overflow
    >
      <p class="floating-media-bar__caption">
        {{ caption }}
      </p>
    </Tooltip>
  </MediaCaptionScrim>
</template>

<style scoped>
/* The chained selector intentionally outranks MediaCaptionScrim's own flex
   layout and z-index, independent of parent/child SFC stylesheet order. */
.floating-media-bar.floating-media-bar {
  z-index: 2;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--spacing-1);
  cursor: default;
  touch-action: auto;
}

.floating-media-bar--draggable {
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.floating-media-bar--draggable:active {
  cursor: grabbing;
}

.floating-media-bar__title {
  grid-column: 1;
  grid-row: 1;
  min-width: 0;
}

.floating-media-bar__controls {
  grid-column: 2;
  grid-row: 1;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--spacing-1);
  min-height: 1.75rem;
}

.floating-media-bar__caption {
  grid-column: 1 / -1;
  margin: 0;
  font-size: 0.8rem;
  color: var(--color-fg-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.floating-media-bar__description {
  display: block;
  max-width: 17.5rem;
  color: var(--color-fg-secondary);
  font-weight: 500;
  white-space: normal;
  overflow-wrap: anywhere;
}

.floating-media-bar__opacity-toggle,
.floating-media-bar__minimize,
.floating-media-bar__close {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 1.75rem;
  height: 1.75rem;
  padding: 0;
  border: none;
  background: none;
  color: var(--color-fg-muted);
  cursor: pointer;
  transition: color 0.2s ease;
}

.floating-media-bar__opacity-toggle:hover,
.floating-media-bar__minimize:hover {
  color: var(--color-fg-primary);
}

.floating-media-bar__opacity-toggle--translucent,
.floating-media-bar__opacity-toggle--translucent:hover {
  color: var(--color-accent-primary);
}

.floating-media-bar__close:hover {
  color: var(--color-status-error);
}

.floating-media-bar__info-icon,
.floating-media-bar__opacity-icon,
.floating-media-bar__minimize-icon,
.floating-media-bar__close-icon {
  width: 1rem;
  height: 1rem;
}
</style>
