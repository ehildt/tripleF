<script setup lang="ts">
import { MessagesSquare, Radio } from '@lucide/vue';

import Tab from '@/components/chat/shared/ui/tab/Tab.vue';
import TabStrip from '@/components/chat/shared/ui/tab-strip/TabStrip.vue';

import { useLeftToolbarView } from './composables/use-left-toolbar-view';
import ConversationList from './conversations/conversation-list/ConversationList.vue';
import Sockets from './sockets/Sockets.vue';
import type { TabsProps } from './Tabs.types';

defineProps<TabsProps>();

const emit = defineEmits<{
  selectConversation: [id: string];
  deleteConversation: [id: string];
  toggleConversationType: [id: string];
  extendConversationRetention: [id: string];
  toggleSubscriptionActive: [index: number];
  toggleSubscriptionStream: [index: number];
  removeSubscription: [index: number];
}>();

const { leftToolbarView, selectLeftToolbarView, areSocketsVisible } =
  useLeftToolbarView();
</script>

<template>
  <div class="tabs">
    <TabStrip>
      <Tab
        :is-active="leftToolbarView === 'conversations'"
        :disabled="!areSocketsVisible"
        :label="$t('common.conversations')"
        @select="selectLeftToolbarView('conversations')"
      >
        <MessagesSquare />
      </Tab>

      <Tab
        v-if="areSocketsVisible"
        :is-active="leftToolbarView === 'sockets'"
        :label="$t('common.sockets')"
        @select="selectLeftToolbarView('sockets')"
      >
        <Radio />
      </Tab>
    </TabStrip>

    <ConversationList
      v-if="leftToolbarView === 'conversations' && conversations.length"
      :conversations="conversations"
      :active-conversation-id="activeConversationId"
      :temporary-retention-minutes="temporaryRetentionMinutes"
      @select-conversation="emit('selectConversation', $event)"
      @delete-conversation="emit('deleteConversation', $event)"
      @toggle-type="emit('toggleConversationType', $event)"
      @extend-retention="emit('extendConversationRetention', $event)"
    />
    <Sockets
      v-if="leftToolbarView === 'sockets' && subscriptions.length"
      :subscriptions="subscriptions"
      :conversation-names-by-event="conversationNamesByEvent"
      @toggle-active="emit('toggleSubscriptionActive', $event)"
      @toggle-stream="emit('toggleSubscriptionStream', $event)"
      @remove-subscription="emit('removeSubscription', $event)"
    />
  </div>
</template>

<style scoped>
.tabs {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-0-5);
  width: 100%;
}
</style>
