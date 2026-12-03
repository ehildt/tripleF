<script setup lang="ts">
/**
 * Example floating popup shown from Settings → Widgets. It renders the real
 * standalone frame and the same on-video title/control scrim as playback, at
 * the configured initial anchor. The preview is not draggable; minimize and
 * close both hide it.
 */
import { PictureInPicture2 } from '@lucide/vue';
import { computed } from 'vue';

import FloatingMediaBar from '@/components/shared/ui/floating-media-bar/FloatingMediaBar.vue';
import FloatingPopout from '@/components/shared/ui/floating-popout/FloatingPopout.vue';
import { POPUP_ANCHOR_STYLES } from '@/components/widgets/popup-anchor-styles.constant';
import { usePopoutSettingsStore } from '@/stores/widgets/popout-settings/popout-settings.store';

import { useWidgetPreview } from '../shared/composables/use-widget-preview';

const popoutSettingsStore = usePopoutSettingsStore();
const { popoutPreviewVisible, hideWidgetPreview } = useWidgetPreview();

const anchorStyle = computed(
  () => POPUP_ANCHOR_STYLES[popoutSettingsStore.popoutAnchor],
);
</script>

<template>
  <FloatingPopout
    v-if="popoutPreviewVisible"
    class="popout-preview"
    :style="anchorStyle"
  >
    <div class="popout-preview__media">
      <PictureInPicture2 class="popout-preview__media-icon" />
      <span class="popout-preview__media-label">{{
        $t('common.videoPreview')
      }}</span>
    </div>

    <FloatingMediaBar
      :title="$t('common.examplePopout')"
      :opacity-percent="100"
      :is-in-playlist="false"
      :is-draggable="false"
      :minimize-title="$t('common.minimizePreview')"
      :close-title="$t('common.closePreview')"
      @minimize="hideWidgetPreview"
      @close="hideWidgetPreview"
    />
  </FloatingPopout>
</template>

<style scoped>
.popout-preview__media {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--spacing-2);
  color: var(--color-fg-muted);
  background-color: color-mix(
    in srgb,
    var(--color-accent-primary) 5%,
    var(--color-bg-primary)
  );
}

.popout-preview__media-icon {
  width: 2rem;
  height: 2rem;
}

.popout-preview__media-label {
  font-family: var(--font-mono);
  font-size: 0.625rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
</style>
