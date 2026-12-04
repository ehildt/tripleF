import type {
  Conversation,
  PersistedConversation,
} from '@/stores/chat/conversation/conversation.model';

/** Conversation storage, retention, and ordered-write workflows. */
export interface ConversationPersistenceSurface {
  /** Load persistent stubs and retained temporary conversations, including grace. */
  loadConversations: (retentionMinutes: number) => Promise<Conversation[]>;
  /** Load one temporary snapshot without treating absence as an error. */
  loadTemporaryConversation: (
    conversationId: string,
  ) => Promise<PersistedConversation | undefined>;
  /** Queue a synchronous snapshot; strict callers receive write failures. */
  persistConversation: (
    conversation: Conversation,
    requireSuccess?: boolean,
  ) => Promise<void>;
  /** Durably prune one request pair before committing its UI deletion. */
  prunePersistentConversationPair: (
    conversation: Conversation,
    requestId: string | undefined,
    exchangeIds: string[],
  ) => Promise<void>;
  /** Remove a temporary snapshot through the conversation's ordered channel. */
  removeConversationLocally: (
    conversationId: string,
    requireSuccess?: boolean,
  ) => Promise<void>;
  /** Delete a server-owned conversation through its ordered channel. */
  deletePersistentConversation: (
    conversationId: string,
    requireSuccess?: boolean,
  ) => Promise<void>;
  /** Wait for all currently queued writes for one conversation. */
  whenConversationPersistenceSettled: (conversationId: string) => Promise<void>;
}
