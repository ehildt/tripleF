import { computed, ref } from 'vue';

import { useTopicDrift } from '@/components/chat/composables/use-topic-drift';
import { useTopicDriftFork } from '@/components/chat/composables/use-topic-drift-fork';

import type { TopicDriftNotificationAction } from '../topic-drift-notification/TopicDriftNotification.types';
import { useActiveConversation } from './use-active-conversation';
import type { TopicDriftNotificationController } from './use-topic-drift-notification.types';

/** Own transient action state for the active conversation's drift notice. */
export function useTopicDriftNotification(): TopicDriftNotificationController {
  const { activeConversation } = useActiveConversation();
  const topicDrift = useTopicDrift();
  const topicDriftFork = useTopicDriftFork();
  const pendingAction = ref<{
    suggestionId: string;
    action: TopicDriftNotificationAction;
  } | null>(null);

  const pendingTopicDrift = computed(() => {
    const suggestion = activeConversation.value?.topicDrift?.suggestion;
    return suggestion?.status === 'pending' ? suggestion : undefined;
  });
  const isTopicDriftBusy = computed(
    () =>
      pendingAction.value !== null &&
      pendingAction.value.suggestionId === pendingTopicDrift.value?.id,
  );

  async function resolveTopicDrift(
    action: TopicDriftNotificationAction,
  ): Promise<void> {
    const conversationId = activeConversation.value?.id;
    const suggestion = pendingTopicDrift.value;
    if (!conversationId || !suggestion || pendingAction.value) return;

    const pending = { suggestionId: suggestion.id, action };
    pendingAction.value = pending;
    try {
      if (action === 'rename') {
        await topicDrift.renameTopicDrift(conversationId, suggestion.id);
      } else if (action === 'fork') {
        await topicDriftFork.forkTopicDrift(conversationId, suggestion.id);
      } else {
        await topicDrift.dismissTopicDrift(conversationId, suggestion.id);
      }
    } finally {
      if (pendingAction.value === pending) pendingAction.value = null;
    }
  }

  return { pendingTopicDrift, isTopicDriftBusy, resolveTopicDrift };
}
