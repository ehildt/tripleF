import { useConversationCatalog } from '@/components/chat/composables/use-conversation-catalog';
import { useConversationPersistence } from '@/components/chat/composables/use-conversation-persistence';
import { useConversationTitle } from '@/components/chat/composables/use-conversation-title';
import { useToast } from '@/composables/use-toast/use-toast';
import { i18n } from '@/i18n/i18n';
import type {
  Conversation,
  TopicDriftSuggestion,
} from '@/stores/chat/conversation/conversation.model';
import { useConversationStore } from '@/stores/chat/conversation/conversation.store';
import { buildTopicDriftFingerprint } from '@/stores/chat/conversation/helpers/build-topic-drift-fingerprint.helper';
import { resolveTopicDriftState } from '@/stores/chat/conversation/helpers/resolve-topic-drift-state.helper';
import type { AssistantConversationCompletionData } from '@/types/assistant-socket-event.model';

interface PendingTopicDrift {
  conversation: Conversation;
  suggestion: TopicDriftSuggestion;
}

interface TopicDriftController {
  applyTopicDrift: (
    conversationStoreId: string,
    requestId: string,
    metadata: AssistantConversationCompletionData | undefined,
  ) => Promise<void>;
  dismissTopicDrift: (
    conversationStoreId: string,
    suggestionId: string,
  ) => Promise<boolean>;
  renameTopicDrift: (
    conversationStoreId: string,
    suggestionId: string,
  ) => Promise<boolean>;
}

/** Own durable topic suggestions and their dismissal/rename resolutions. */
export function useTopicDrift(): TopicDriftController {
  const conversationStore = useConversationStore();
  const catalog = useConversationCatalog();
  const persistence = useConversationPersistence();
  const titleActions = useConversationTitle();
  const toast = useToast();

  async function getPendingTopicDrift(
    conversationStoreId: string,
    suggestionId: string,
  ): Promise<PendingTopicDrift | undefined> {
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

  async function applyTopicDrift(
    conversationStoreId: string,
    requestId: string,
    metadata: AssistantConversationCompletionData | undefined,
  ): Promise<void> {
    const drift = metadata?.topicDrift;
    if (!metadata || !drift || metadata.initialTitle || metadata.titleAction) {
      return;
    }

    const conversation =
      await catalog.loadConversationForWrite(conversationStoreId);
    if (
      !conversation ||
      conversation.title !== metadata.sourceTitle ||
      conversation.discardedRequestIds?.includes(requestId)
    )
      return;
    const assistant = conversation.exchanges.find(
      (exchange) =>
        exchange.role === 'assistant' && exchange.requestId === requestId,
    );
    if (!assistant) return;

    const fingerprint = buildTopicDriftFingerprint(
      metadata.sourceTitle,
      drift.topic,
      drift.title,
    );
    const previous = conversation.topicDrift;
    if (
      previous?.suggestion?.id === requestId ||
      previous?.dismissedFingerprints.includes(fingerprint) ||
      (previous?.suggestion?.fingerprint === fingerprint &&
        previous.suggestion.status !== 'pending')
    ) {
      return;
    }

    const suggestion: TopicDriftSuggestion = {
      id: requestId,
      fingerprint,
      title: drift.title,
      topic: drift.topic,
      sourceTitle: metadata.sourceTitle,
      requestId,
      exchangeId: assistant.id,
      createdAt: Date.now(),
      status: 'pending',
    };
    const next = {
      suggestion,
      dismissedFingerprints: previous?.dismissedFingerprints ?? [],
    };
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
    }
  }

  async function dismissTopicDrift(
    conversationStoreId: string,
    suggestionId: string,
  ): Promise<boolean> {
    const pending = await getPendingTopicDrift(
      conversationStoreId,
      suggestionId,
    );
    if (!pending) return false;
    const { conversation } = pending;
    const previous = conversation.topicDrift;
    const next = resolveTopicDriftState(
      previous,
      'dismissed',
      suggestionId,
      Date.now(),
    );
    conversationStore.setTopicDrift(conversationStoreId, next);

    try {
      await persistence.persistConversation(conversation, true);
      return true;
    } catch {
      conversationStore.replaceTopicDriftIfCurrent(
        conversationStoreId,
        next,
        previous,
      );
      toast.error(i18n.global.t('toast.topicDriftSaveFailed'));
      return false;
    }
  }

  async function renameTopicDrift(
    conversationStoreId: string,
    suggestionId: string,
  ): Promise<boolean> {
    const pending = await getPendingTopicDrift(
      conversationStoreId,
      suggestionId,
    );
    if (!pending) return false;
    const renamed = await titleActions.renameConversationStrict(
      conversationStoreId,
      pending.suggestion.title,
      { suggestionId },
    );
    if (renamed) {
      toast.success(i18n.global.t('toast.conversationRenamed'));
    }
    return renamed;
  }

  return { applyTopicDrift, dismissTopicDrift, renameTopicDrift };
}
