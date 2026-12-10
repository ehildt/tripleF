<script setup lang="ts">
import {
  Lock,
  Radio,
  Tag,
  Timer,
  TimerOff,
  TimerReset,
  Trash2,
} from '@lucide/vue';
import { computed, ref } from 'vue';

import ToolbarListItem from '@/components/chat/shared/ui/toolbar-list-item/ToolbarListItem.vue';
import Tooltip from '@/components/shared/ui/tooltip/Tooltip.vue';
import { stripHtml } from '@/utils/strip-html/strip-html.helper';

import type { ConversationItemProps } from './ConversationItem.types';
import { renderConversationTitle } from './render-conversation-title.helper';

const props = defineProps<ConversationItemProps>();

const titleHtml = computed(() =>
  renderConversationTitle(props.title || '(untitled)'),
);
const titleText = computed(() => stripHtml(titleHtml.value));

const emit = defineEmits<{
  selectConversation: [];
  deleteConversation: [];
  toggleConversationType: [];
  extendConversationRetention: [];
}>();

/** Which action button is mid "pop" animation. */
const pressedAction = ref<'storage' | 'extend' | 'delete' | null>(null);

function press(action: 'storage' | 'extend' | 'delete'): void {
  pressedAction.value = action;
  window.setTimeout(() => {
    if (pressedAction.value === action) pressedAction.value = null;
  }, 300);
}
</script>

<template>
  <ToolbarListItem
    class="conversation-item"
    :class="{
      'conversation-item--warning': isWarning,
      'conversation-item--locked': isLocked,
    }"
    :is-inactive="!isActive"
    is-interactive
    @select="$emit('selectConversation')"
  >
    <Tooltip
      :text="titleText"
      :positions="['top']"
      max-width="20rem"
      only-when-overflow
    >
      <!-- eslint-disable vue/no-v-html -- Restrictive local DOMPurify allowlist; stored titles remain unchanged. -->
      <div class="conversation-item__title" v-html="titleHtml"></div>
      <!-- eslint-enable vue/no-v-html -->
    </Tooltip>
    <div class="conversation-item__top">
      <span
        v-if="contextUsagePercent != null"
        class="conversation-item__context"
        >{{ contextUsagePercent }}</span
      >
      <div class="conversation-item__icons">
        <Tooltip v-if="event" :text="event" :positions="['bottom', 'top']">
          <Radio class="conversation-item__icon" />
        </Tooltip>
        <Tooltip v-if="roomId" :text="roomId" :positions="['bottom', 'top']">
          <Tag class="conversation-item__icon" />
        </Tooltip>

        <Tooltip
          v-if="canExtendRetention"
          :text="$t('common.extendTemporaryConversation')"
          :positions="['bottom', 'top']"
        >
          <button
            type="button"
            class="conversation-item__action"
            :class="{
              'conversation-item__action--pressed': pressedAction === 'extend',
            }"
            :aria-label="$t('common.extendTemporaryConversation')"
            @click.stop="
              press('extend');
              emit('extendConversationRetention');
            "
          >
            <TimerReset class="conversation-item__action-icon" />
          </button>
        </Tooltip>

        <Tooltip
          :text="
            type === 'temporary'
              ? $t('common.pinToPersistent')
              : $t('common.unpinToTemporary')
          "
          :positions="['bottom', 'top']"
        >
          <template #content>
            <div class="conversation-item__storage-tooltip">
              <span>
                {{
                  type === 'temporary'
                    ? $t('common.pinToPersistent')
                    : $t('common.unpinToTemporary')
                }}
              </span>
              <span
                v-if="type === 'temporary' && isLocked"
                class="conversation-item__storage-tooltip-expiry"
              >
                {{ $t('common.conversationLocked') }}
              </span>
              <span
                v-if="type === 'temporary' && !isLocked && expiresLabel"
                class="conversation-item__storage-tooltip-expiry"
              >
                {{ $t('common.expiresIn', { time: expiresLabel }) }}
              </span>
            </div>
          </template>
          <button
            type="button"
            class="conversation-item__action"
            :class="{
              'conversation-item__action--persistent': type === 'persistent',
              'conversation-item__action--pressed': pressedAction === 'storage',
            }"
            :aria-label="
              type === 'temporary'
                ? $t('common.pinToPersistent')
                : $t('common.unpinToTemporary')
            "
            @click.stop="
              press('storage');
              emit('toggleConversationType');
            "
          >
            <Lock
              v-if="type === 'temporary' && isLocked"
              class="conversation-item__action-icon"
            />
            <Timer
              v-if="type === 'temporary' && !isLocked"
              class="conversation-item__action-icon"
            />
            <TimerOff
              v-if="type === 'persistent'"
              class="conversation-item__action-icon"
            />
          </button>
        </Tooltip>

        <Tooltip :text="$t('common.delete')" :positions="['top', 'bottom']">
          <button
            class="conversation-item__action conversation-item__action--danger"
            :class="{
              'conversation-item__action--pressed': pressedAction === 'delete',
            }"
            type="button"
            :aria-label="$t('common.delete')"
            @click.stop="
              press('delete');
              emit('deleteConversation');
            "
          >
            <Trash2 class="conversation-item__action-icon" />
          </button>
        </Tooltip>
      </div>
    </div>
  </ToolbarListItem>
</template>

<style scoped>
.conversation-item.conversation-item--warning {
  border-color: var(--color-status-warning);
  animation: conversation-item-warning 2.4s ease-in-out infinite;
}

.conversation-item.conversation-item--locked {
  border-color: var(--color-status-warning);
}

.conversation-item__title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conversation-item__top {
  display: flex;
  align-items: center;
  gap: var(--spacing-1-5);
  flex-shrink: 0;
}

.conversation-item__context {
  font-size: 0.625rem;
  color: var(--color-fg-muted);
  flex-shrink: 0;
}

.conversation-item__icons {
  display: flex;
  align-items: center;
  gap: var(--spacing-1-5);
  flex-shrink: 0;
}

.conversation-item__icon {
  width: 0.75rem;
  height: 0.75rem;
  flex-shrink: 0;
  color: var(--color-fg-muted);
}

/* Storage, extension, and delete actions — match the history-item styling. */
.conversation-item__action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: var(--spacing-0-5);
  color: var(--color-fg-muted);
  transition: color 0.2s ease;
  cursor: pointer;
  flex-shrink: 0;
  border: none;
  background: transparent;
}

.conversation-item__action:hover {
  color: var(--color-accent-primary);
}

.conversation-item__action--persistent {
  color: var(--color-accent-primary);
}

.conversation-item__action--danger:hover {
  color: var(--color-status-error);
}

.conversation-item__action--pressed .conversation-item__action-icon {
  animation: conversation-item-pop 0.3s ease;
}

.conversation-item__action-icon {
  width: 0.75rem;
  height: 0.75rem;
}

.conversation-item__storage-tooltip {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.conversation-item__storage-tooltip-expiry {
  color: var(--color-fg-muted);
}

@keyframes conversation-item-warning {
  0%,
  100% {
    border-color: color-mix(
      in srgb,
      var(--color-status-warning) 45%,
      transparent
    );
  }
  50% {
    border-color: var(--color-status-warning);
  }
}

@media (prefers-reduced-motion: reduce) {
  .conversation-item.conversation-item--warning {
    animation: none;
  }
}

@keyframes conversation-item-pop {
  0% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.2);
  }
  100% {
    transform: scale(1);
  }
}
</style>
