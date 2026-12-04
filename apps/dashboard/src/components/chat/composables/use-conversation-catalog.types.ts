import type {
  Conversation,
  ConversationType,
} from '@/stores/chat/conversation/conversation.model';

/** Catalog loading, restoration, creation, and persistence workflows. */
export interface ConversationCatalogSurface {
  /** Load stubs and restore the last active local or server conversation. */
  bootstrapConversations: () => Promise<void>;
  /** Persist active-conversation changes as the restoration bookmark. */
  watchActiveConversationBookmark: () => void;
  /** Join or start a full-content load for one conversation. */
  loadConversation: (conversationStoreId: string) => Promise<boolean>;
  /** Ensure full content is available before a mutating workflow. */
  loadConversationForWrite: (
    conversationStoreId: string,
  ) => Promise<Conversation | undefined>;
  /** Return the active conversation or create a temporary one. */
  ensureConversation: () => Conversation;
  /** Create, activate, and persist a new conversation. */
  createNewConversation: (
    type?: ConversationType,
    event?: string,
    roomId?: string,
    initial?: Partial<Conversation>,
  ) => Conversation;
  /** Restore a recovered conversation unless its server counterpart exists. */
  restoreConversation: (conversation: Conversation) => Conversation;
  /** Activate a known conversation and trigger its full-content load. */
  setActiveConversation: (conversationStoreId: string) => void;
  /** Rename a loaded conversation and persist the change. */
  renameConversation: (
    conversationStoreId: string,
    title: string,
  ) => Promise<void>;
  /** Extend a temporary conversation by three days without touching activity. */
  extendTemporaryConversation: (conversationStoreId: string) => Promise<void>;
  /** Switch temporary/persistent ownership and persist the result. */
  toggleConversationType: (conversationStoreId: string) => Promise<void>;
}
