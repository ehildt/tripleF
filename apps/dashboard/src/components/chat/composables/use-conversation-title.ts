import { useConversationCatalog } from '@/components/chat/composables/use-conversation-catalog';
import { useConversationPersistence } from '@/components/chat/composables/use-conversation-persistence';
import { useToast } from '@/composables/use-toast/use-toast';
import { i18n } from '@/i18n/i18n';
import { useConversationStore } from '@/stores/chat/conversation/conversation.store';
import { clearPendingTopicDrift } from '@/stores/chat/conversation/helpers/clear-pending-topic-drift.helper';
import { matchesConversationSourceTitle } from '@/stores/chat/conversation/helpers/matches-conversation-source-title.helper';
import { resolveTopicDriftState } from '@/stores/chat/conversation/helpers/resolve-topic-drift-state.helper';
import type { AssistantConversationCompletionData } from '@/types/assistant-socket-event.model';

interface TopicTitleResolution {
  suggestionId: string;
}

interface ConversationTitleController {
  applyConversationTitle: (
    conversationStoreId: string,
    requestId: string,
    metadata: AssistantConversationCompletionData | undefined,
  ) => Promise<void>;
  renameConversationStrict: (
    conversationStoreId: string,
    title: string,
    topicResolution?: TopicTitleResolution,
  ) => Promise<boolean>;
}

/** Own guarded title changes and their durable persistence. */
export function useConversationTitle(): ConversationTitleController {
  const conversationStore = useConversationStore();
  const catalog = useConversationCatalog();
  const persistence = useConversationPersistence();
  const toast = useToast();

  async function renameConversationStrict(
    conversationStoreId: string,
    title: string,
    topicResolution?: TopicTitleResolution,
  ): Promise<boolean> {
    const conversation =
      await catalog.loadConversationForWrite(conversationStoreId);
    if (!conversation || !title) return false;

    const previousTitle = conversation.title;
    const previousTopicDrift = conversation.topicDrift;
    if (!conversationStore.renameConversation(conversationStoreId, title)) {
      return false;
    }

    const nextTopicDrift = topicResolution
      ? resolveTopicDriftState(
          previousTopicDrift,
          'renamed',
          topicResolution.suggestionId,
          Date.now(),
        )
      : clearPendingTopicDrift(previousTopicDrift);
    if (nextTopicDrift !== previousTopicDrift) {
      conversationStore.setTopicDrift(conversationStoreId, nextTopicDrift);
    }

    try {
      await persistence.persistConversation(conversation, true);
      return true;
    } catch {
      const current = conversationStore.getConversation(conversationStoreId);
      if (
        current?.title === title &&
        conversationStore.replaceTopicDriftIfCurrent(
          conversationStoreId,
          nextTopicDrift,
          previousTopicDrift,
        )
      ) {
        conversationStore.renameConversation(
          conversationStoreId,
          previousTitle,
        );
      }
      toast.error(i18n.global.t('toast.conversationTitleUpdateFailed'));
      return false;
    }
  }

  async function applyConversationTitle(
    conversationStoreId: string,
    requestId: string,
    metadata: AssistantConversationCompletionData | undefined,
  ): Promise<void> {
    const title = metadata?.titleAction?.title ?? metadata?.initialTitle;
    if (!metadata || !title) return;
    if (
      !metadata.titleAction &&
      metadata.sourceTitle !== i18n.global.t('common.newConversation')
    ) {
      return;
    }

    const conversation =
      await catalog.loadConversationForWrite(conversationStoreId);
    if (
      !conversation ||
      !matchesConversationSourceTitle(
        conversation,
        metadata.sourceTitle,
        requestId,
      )
    ) {
      return;
    }

    await renameConversationStrict(conversationStoreId, title);
  }

  return { applyConversationTitle, renameConversationStrict };
}
