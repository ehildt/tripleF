import { useConversationCatalog } from '@/components/chat/composables/use-conversation-catalog';
import { useConversationPersistence } from '@/components/chat/composables/use-conversation-persistence';
import { useForkConversation } from '@/components/chat/composables/use-fork-conversation';
import { useToast } from '@/composables/use-toast/use-toast';
import { i18n } from '@/i18n/i18n';
import type {
  Conversation,
  ConversationTopicDriftState,
  TopicDriftSuggestion,
} from '@/stores/chat/conversation/conversation.model';
import { useConversationStore } from '@/stores/chat/conversation/conversation.store';
import { resolveTopicDriftState } from '@/stores/chat/conversation/helpers/resolve-topic-drift-state.helper';
import { createId } from '@/utils/create-id/create-id.helper';

interface PendingTopicDriftFork {
  conversation: Conversation;
  suggestion: TopicDriftSuggestion;
}

interface TopicDriftForkController {
  forkTopicDrift: (
    conversationStoreId: string,
    suggestionId: string,
  ) => Promise<boolean>;
}

/** Own resumable fork claiming, durable source resolution, and activation. */
export function useTopicDriftFork(): TopicDriftForkController {
  const conversationStore = useConversationStore();
  const catalog = useConversationCatalog();
  const persistence = useConversationPersistence();
  const forkActions = useForkConversation();
  const toast = useToast();

  async function getPendingFork(
    conversationStoreId: string,
    suggestionId: string,
  ): Promise<PendingTopicDriftFork | undefined> {
    const conversation =
      await catalog.loadConversationForWrite(conversationStoreId);
    const suggestion = conversation?.topicDrift?.suggestion;
    if (
      !conversation ||
      !suggestion ||
      suggestion.id !== suggestionId ||
      suggestion.status !== 'pending'
    ) {
      return undefined;
    }
    return { conversation, suggestion };
  }

  async function claimForkTarget(
    pending: PendingTopicDriftFork,
  ): Promise<PendingTopicDriftFork | undefined> {
    const { conversation, suggestion } = pending;
    if (suggestion.forkedConversationId) return pending;

    const targetConversationId = createId();
    const previous = conversation.topicDrift;
    const next: ConversationTopicDriftState = {
      suggestion: { ...suggestion, forkedConversationId: targetConversationId },
      dismissedFingerprints: previous?.dismissedFingerprints ?? [],
    };
    conversationStore.setTopicDrift(conversation.id, next);

    try {
      await persistence.persistConversation(conversation, true);
    } catch {
      conversationStore.replaceTopicDriftIfCurrent(
        conversation.id,
        next,
        previous,
      );
      toast.error(i18n.global.t('toast.topicDriftSaveFailed'));
      return undefined;
    }

    const current = conversation.topicDrift?.suggestion;
    if (
      !current ||
      current.id !== suggestion.id ||
      current.status !== 'pending' ||
      current.forkedConversationId !== targetConversationId
    ) {
      return undefined;
    }
    return { conversation, suggestion: current };
  }

  async function forkTopicDrift(
    conversationStoreId: string,
    suggestionId: string,
  ): Promise<boolean> {
    const pending = await getPendingFork(conversationStoreId, suggestionId);
    if (!pending) return false;
    const claimed = await claimForkTarget(pending);
    if (!claimed) return false;

    const { conversation, suggestion } = claimed;
    const targetConversationId = suggestion.forkedConversationId;
    if (!targetConversationId) return false;
    const fork = await forkActions.forkConversation(
      conversationStoreId,
      suggestion.title,
      suggestion.requestId,
      targetConversationId,
    );
    if (!fork) return false;

    const previous = conversation.topicDrift;
    const current = previous?.suggestion;
    if (
      !current ||
      current.id !== suggestionId ||
      current.status !== 'pending' ||
      current.forkedConversationId !== targetConversationId
    ) {
      return false;
    }

    const next = resolveTopicDriftState(
      previous,
      'forked',
      suggestionId,
      Date.now(),
    );
    conversationStore.setTopicDrift(conversationStoreId, next);
    try {
      await persistence.persistConversation(conversation, true);
    } catch {
      conversationStore.replaceTopicDriftIfCurrent(
        conversationStoreId,
        next,
        previous,
      );
      toast.error(i18n.global.t('toast.topicDriftSaveFailed'));
      return false;
    }

    forkActions.activateForkedConversation(fork);
    toast.success(i18n.global.t('toast.conversationForked'));
    return true;
  }

  return { forkTopicDrift };
}
