import { useConversationCatalog } from '@/components/chat/composables/use-conversation-catalog';
import { useConversationPersistence } from '@/components/chat/composables/use-conversation-persistence';
import type {
  Conversation,
  ConversationSubscription,
} from '@/stores/chat/conversation/conversation.model';
import { useConversationStore } from '@/stores/chat/conversation/conversation.store';

type ConversationConfigPatch = Partial<
  Pick<
    Conversation,
    | 'model'
    | 'numCtx'
    | 'think'
    | 'stream'
    | 'event'
    | 'roomId'
    | 'obsidianAutoSave'
    | 'obsidianWorkingNotePath'
    | 'obsidianConversationFolder'
  >
>;

interface ConversationConfiguration {
  patchConversation: (
    conversationStoreId: string,
    patch: ConversationConfigPatch,
  ) => Promise<void>;
  setConversationId: (
    conversationStoreId: string,
    serverConversationId: string,
  ) => Promise<void>;
  setSavedFileInfos: (
    conversationStoreId: string,
    files: File[],
  ) => Promise<void>;
  setSubscriptions: (
    conversationStoreId: string,
    subscriptions: ConversationSubscription[],
  ) => Promise<void>;
}

/** Persist configuration changes after hydrating their target record. */
export function useConversationConfiguration(): ConversationConfiguration {
  const conversationStore = useConversationStore();
  const catalog = useConversationCatalog();
  const persistence = useConversationPersistence();

  async function write(
    conversationStoreId: string,
    mutation: (conversation: Conversation) => void,
  ): Promise<void> {
    const current = conversationStore.getConversation(conversationStoreId);
    const conversation = current?.loaded
      ? current
      : await catalog.loadConversationForWrite(conversationStoreId);
    if (!conversation) return;
    mutation(conversation);
    await persistence.persistConversation(conversation);
  }

  function patchConversation(
    conversationStoreId: string,
    patch: ConversationConfigPatch,
  ): Promise<void> {
    return write(conversationStoreId, () => {
      conversationStore.patchConversation(conversationStoreId, patch);
    });
  }

  function setConversationId(
    conversationStoreId: string,
    serverConversationId: string,
  ): Promise<void> {
    return write(conversationStoreId, () => {
      conversationStore.setConversationId(
        conversationStoreId,
        serverConversationId,
      );
    });
  }

  function setSavedFileInfos(
    conversationStoreId: string,
    files: File[],
  ): Promise<void> {
    return write(conversationStoreId, () => {
      conversationStore.setSavedFileInfos(conversationStoreId, files);
    });
  }

  function setSubscriptions(
    conversationStoreId: string,
    subscriptions: ConversationSubscription[],
  ): Promise<void> {
    return write(conversationStoreId, () => {
      conversationStore.setSubscriptions(conversationStoreId, subscriptions);
    });
  }

  return {
    patchConversation,
    setConversationId,
    setSavedFileInfos,
    setSubscriptions,
  };
}
