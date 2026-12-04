<script setup lang="ts">
import { useConversationList } from './composables/use-conversation-list';
import ConversationItem from './conversation-item/ConversationItem.vue';
import type { ConversationListProps } from './ConversationList.types';

const props = defineProps<ConversationListProps>();

defineEmits<{
  'select-conversation': [id: string];
  'delete-conversation': [id: string];
  'toggle-type': [id: string];
  'extend-retention': [id: string];
}>();

const { conversationsSortedByUpdated, getConversationItemProps } =
  useConversationList(props);
</script>

<template>
  <div class="conversation-list">
    <ConversationItem
      v-for="c in conversationsSortedByUpdated"
      :key="c.id"
      v-bind="getConversationItemProps(c)"
      :is-active="c.id === activeConversationId"
      @select-conversation="$emit('select-conversation', c.id)"
      @delete-conversation="$emit('delete-conversation', c.id)"
      @toggle-conversation-type="$emit('toggle-type', c.id)"
      @extend-conversation-retention="$emit('extend-retention', c.id)"
    />
  </div>
</template>

<style scoped>
.conversation-list {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-0-5);
  width: 100%;
  min-width: 0;
  overflow-y: auto;
  max-height: calc(10 * 3.5rem);
}
</style>
