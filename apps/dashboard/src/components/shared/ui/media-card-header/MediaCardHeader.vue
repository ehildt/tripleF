<script setup lang="ts">
/**
 * Header row of a media surface card: a plain title (truncated to one line by
 * default, or clamped to two for hero titles), with a source-link action and
 * optional trailing actions (info toggle, playlist toggle) on the right. Used
 * by video surfaces and their shared player overlay.
 */
import { Link } from '@lucide/vue';
import { computed } from 'vue';

import MotionIcon from '@/components/shared/ui/motion-icon/MotionIcon.vue';
import Tooltip from '@/components/shared/ui/tooltip/Tooltip.vue';
import { renderMarkdown } from '@/utils/render-markdown/render-markdown.helper';

import type { MediaCardHeaderProps } from './MediaCardHeader.types';

const props = withDefaults(defineProps<MediaCardHeaderProps>(), {
  clamp: 1,
  tooltip: false,
  flush: false,
  markdown: false,
});

const titleClasses = computed(() => ({
  'media-card-header__title--clamp-2': props.clamp === 2,
}));

const titleHtml = computed(() =>
  props.markdown && props.title
    ? renderMarkdown(props.title, {
        inline: true,
        // Titles are never anchors. Markdown link labels remain formatted
        // text; the dedicated source action owns external navigation.
        linksAsText: true,
      })
    : '',
);
</script>

<template>
  <div class="media-card-header" :class="{ 'media-card-header--flush': flush }">
    <!-- Tooltip is display:contents and disabled unless asked for, so the
         title element always sits directly in the flex row. -->
    <Tooltip
      :text="title ?? ''"
      :max-width="'280px'"
      :disabled="!tooltip"
      only-when-overflow
    >
      <!-- eslint-disable vue/no-v-html -- Inline Markdown is rendered by markdown-it and sanitized by DOMPurify. -->
      <span
        v-if="title && markdown"
        class="media-card-header__title"
        :class="titleClasses"
        v-html="titleHtml"
      />
      <!-- eslint-enable vue/no-v-html -->
      <span
        v-if="title && !markdown"
        class="media-card-header__title"
        :class="titleClasses"
        >{{ title }}</span
      >
    </Tooltip>
    <div v-if="url || $slots.actions" class="media-card-header__actions">
      <Tooltip
        v-if="url"
        :text="$t('common.openSourceInNewTab')"
        :max-width="'280px'"
      >
        <a
          class="media-card-header__source-link"
          :href="url"
          target="_blank"
          rel="noopener noreferrer"
          :aria-label="$t('common.openSourceInNewTab')"
          @pointerdown.stop
          @click.stop
        >
          <MotionIcon><Link :size="16" /></MotionIcon>
        </a>
      </Tooltip>
      <slot name="actions" />
    </div>
  </div>
</template>

<style scoped>
.media-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-2);
  padding: 0.5rem;
}

.media-card-header--flush {
  padding: 0;
}

.media-card-header__title {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 0.9rem;
  font-weight: 600;
  line-height: 1.3;
  color: var(--color-fg-primary);
  text-decoration: none;
  /* Single-line ellipsis: long titles truncate to one row; the full title
     is available on hover via the tooltip. */
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Hero titles: two-line clamp instead of the single-line ellipsis. */
.media-card-header__title--clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  white-space: normal;
  overflow: hidden;
}

.media-card-header__actions {
  display: flex;
  align-items: center;
  gap: var(--spacing-1-5);
  flex-shrink: 0;
}

.media-card-header__source-link {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  padding: var(--spacing-1-5);
  color: var(--color-fg-muted);
  text-decoration: none;
  transition: color 0.2s ease;
}

.media-card-header__source-link:hover {
  color: var(--color-fg-primary);
}
</style>
