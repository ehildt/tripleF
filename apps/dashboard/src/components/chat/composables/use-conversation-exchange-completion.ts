import { buildAssistantCompletionPatch } from '@/components/chat/composables/helpers/build-assistant-completion-patch.helper';
import type { AssistantCompletionTokenData } from '@/components/chat/composables/helpers/build-assistant-completion-patch.helper.types';
import { resolveMergedSourceExchanges } from '@/components/chat/composables/helpers/resolve-merged-source-exchanges.helper';
import { useConversationCatalog } from '@/components/chat/composables/use-conversation-catalog';
import { useConversationPersistence } from '@/components/chat/composables/use-conversation-persistence';
import type { Conversation } from '@/stores/chat/conversation/conversation.model';
import { useConversationStore } from '@/stores/chat/conversation/conversation.store';
import { appendDiscardedRequestId } from '@/stores/chat/conversation/helpers/append-discarded-request-id.helper';
import { useMergeSelectionStore } from '@/stores/chat/conversation/merge-selection/merge-selection.store';

interface ConversationExchangeCompletion {
  markExchangeDone: (
    conversationStoreId: string,
    requestId: string,
    tokenData?: AssistantCompletionTokenData,
  ) => Promise<void>;
  markExchangeError: (
    conversationStoreId: string,
    requestId: string,
    errorMessage?: string,
  ) => Promise<void>;
  markExchangeCancelled: (
    conversationStoreId: string,
    requestId: string,
  ) => Promise<void>;
}

/** Own terminal exchange transitions, merge resolution, and persistence. */
export function useConversationExchangeCompletion(): ConversationExchangeCompletion {
  const conversationStore = useConversationStore();
  const mergeSelectionStore = useMergeSelectionStore();
  const catalog = useConversationCatalog();
  const persistence = useConversationPersistence();

  async function write(
    conversationStoreId: string,
    mutation: (conversation: Conversation) => boolean,
  ): Promise<void> {
    const current = conversationStore.getConversation(conversationStoreId);
    const conversation = current?.loaded
      ? current
      : await catalog.loadConversationForWrite(conversationStoreId);
    if (!conversation || !mutation(conversation)) return;
    await persistence.persistConversation(conversation);
  }

  function markExchangeDone(
    conversationStoreId: string,
    requestId: string,
    tokenData?: AssistantCompletionTokenData,
  ): Promise<void> {
    return write(conversationStoreId, (conversation) => {
      const assistant = conversation.exchanges.find(
        (exchange) =>
          exchange.requestId === requestId && exchange.role === 'assistant',
      );
      if (assistant) {
        conversationStore.patchAssistantExchange(
          conversationStoreId,
          requestId,
          buildAssistantCompletionPatch(
            conversation.exchanges,
            requestId,
            tokenData,
          ),
          true,
        );
      } else {
        conversationStore.touchConversation(conversationStoreId);
      }

      const merged = resolveMergedSourceExchanges(conversation, requestId);
      if (merged) {
        conversationStore.consumeMergedSources(
          conversationStoreId,
          requestId,
          merged.originRequestIds,
        );
        mergeSelectionStore.resolvePendingMerge(
          conversationStoreId,
          requestId,
          merged.sourceExchangeIds,
        );
      }
      return true;
    });
  }

  function markExchangeError(
    conversationStoreId: string,
    requestId: string,
    errorMessage?: string,
  ): Promise<void> {
    return write(conversationStoreId, (conversation) => {
      const assistant = conversation.exchanges.find(
        (exchange) =>
          exchange.requestId === requestId && exchange.role === 'assistant',
      );
      if (!assistant) return false;

      conversationStore.patchAssistantExchange(
        conversationStoreId,
        requestId,
        {
          status: 'error',
          ...(errorMessage ? { content: errorMessage } : {}),
        },
        true,
      );
      const merged = resolveMergedSourceExchanges(conversation, requestId);
      if (merged) {
        mergeSelectionStore.resolvePendingMerge(
          conversationStoreId,
          requestId,
          merged.sourceExchangeIds,
        );
      }
      return true;
    });
  }

  function markExchangeCancelled(
    conversationStoreId: string,
    requestId: string,
  ): Promise<void> {
    return write(conversationStoreId, (conversation) => {
      const assistant = conversation.exchanges.find(
        (exchange) =>
          exchange.requestId === requestId && exchange.role === 'assistant',
      );
      if (!assistant) return false;

      conversationStore.patchAssistantExchange(
        conversationStoreId,
        requestId,
        {
          status: 'done',
          activity: undefined,
          activityLanguage: undefined,
          reasoning: undefined,
          toolCalls: undefined,
        },
        true,
      );
      conversationStore.setDiscardedRequestIds(
        conversationStoreId,
        appendDiscardedRequestId(conversation.discardedRequestIds, requestId),
      );
      // Cancellation settles the pending request but leaves every selected
      // source available for a later merge retry.
      mergeSelectionStore.resolvePendingMerge(
        conversationStoreId,
        requestId,
        [],
      );
      return true;
    });
  }

  return { markExchangeDone, markExchangeError, markExchangeCancelled };
}
