<script setup lang="ts">
import { MessageSquarePlus } from '@lucide/vue';

import ToolbarMenuTrigger from '@/components/chat/chat-prompt-action-bar/prompt-menu/shared/ui/toolbar-menu-trigger/ToolbarMenuTrigger.vue';

import ConversationActionButtons from './conversation-action-buttons/ConversationActionButtons.vue';
import ConversationContextSelect from './conversation-context-select/ConversationContextSelect.vue';
import ConversationEventSelect from './conversation-event-select/ConversationEventSelect.vue';
import ConversationNameInput from './conversation-name-input/ConversationNameInput.vue';
import ConversationRoomSelect from './conversation-room-select/ConversationRoomSelect.vue';
import type { ConversationMenuProps } from './ConversationMenu.types';

defineProps<ConversationMenuProps>();

const emit = defineEmits<{
  toggleMenu: [];
  close: [];
  'update:name': [value: string];
  'update:event': [value: string];
  'update:roomId': [value: string];
  'update:numCtx': [value: string];
  create: [type: 'temporary' | 'persistent'];
}>();

/** Pressing Enter in the optional name field creates a temporary
 *  conversation — the same as clicking the "temporary" button. */
function onSubmitTemporary() {
  emit('create', 'temporary');
}

/** Quick creation never consumes a draft name left in the options menu. */
function onQuickCreate() {
  emit('update:name', '');
  emit('create', 'temporary');
}

function onCreate(type: 'temporary' | 'persistent') {
  emit('create', type);
}
</script>

<template>
  <ToolbarMenuTrigger
    :is-open="isOpen"
    :is-disabled="isDisabled"
    :blinking="hasNoActiveConversation"
    :title="$t('common.newChatTooltip')"
    :trigger-icon="MessageSquarePlus"
    primary-action-on-click
    @primary-action="onQuickCreate"
    @toggle-menu="emit('toggleMenu')"
    @close="emit('close')"
  >
    <template #tooltip>
      <span class="conversation-menu__trigger-tooltip">
        {{ $t('common.newChatTooltip') }}
      </span>
    </template>
    <div class="conversation-menu__content">
      <ConversationNameInput
        :model-value="name"
        :placeholder="$t('common.conversationName')"
        @update:model-value="emit('update:name', $event)"
        @submit="onSubmitTemporary"
      />
      <ConversationContextSelect
        :model-value="numCtxValue"
        :options="contextOptions"
        @update:model-value="emit('update:numCtx', $event)"
      />
      <ConversationEventSelect
        :model-value="event"
        :options="availableEvents"
        @update:model-value="emit('update:event', $event)"
      />
      <ConversationRoomSelect
        :model-value="roomId"
        :options="availableRooms"
        @update:model-value="emit('update:roomId', $event)"
      />
      <ConversationActionButtons @create="onCreate" />
    </div>
  </ToolbarMenuTrigger>
</template>

<style scoped>
.conversation-menu__trigger-tooltip {
  display: block;
  white-space: pre-line;
}

.conversation-menu__content {
  padding: var(--spacing-1);
  display: flex;
  flex-direction: column;
  gap: var(--spacing-1);
}
</style>
