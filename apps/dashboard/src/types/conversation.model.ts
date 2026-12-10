import type {
  ConversationSubscription,
  ConversationTopicDriftState,
  ConversationType,
  Exchange,
  SavedFileInfo,
  UploadedImage,
} from '../stores/chat/conversation/conversation.model';

/**
 * Client mirror of ConversationContentDto in the server's persistence
 * conversation DTO. Optional fields support older persisted records.
 */
export interface ConversationContent {
  /** Client-owned conversation record identifier. */
  id: string;
  /** Display title stored with the conversation. */
  title?: string;
  /** Model selected for the conversation. */
  model?: string;
  /** Serialized context-window size selected for the conversation. */
  numCtx?: string;
  /** Model thinking level selected for the conversation. */
  think?: string;
  /** Whether the conversation requests streaming responses. */
  stream?: boolean;
  /** Whether autonomous post-research Obsidian curation is permitted. */
  obsidianAutoSave?: boolean;
  /** Vault-relative path of the explicitly adopted working note. */
  obsidianWorkingNotePath?: string;
  /** Stable root folder containing notes created for this conversation. */
  obsidianConversationFolder?: string;
  /** Socket event associated with the conversation. */
  event?: string;
  /** Socket room associated with the conversation. */
  roomId?: string;
  /** Whether the conversation is temporary or persistent. */
  type?: ConversationType;
  /** Optional background task identifier. */
  task?: string;
  /** Server-owned persistent conversation identifier. */
  conversationId: string;
  /** User and assistant exchanges persisted with the conversation. */
  exchanges: Exchange[];
  /** Metadata for files selected or uploaded during the conversation. */
  savedFileInfos?: SavedFileInfo[];
  /** Uploaded images available to the conversation. */
  uploadedImages?: UploadedImage[];
  /** Last known image-selection state keyed by image hash. */
  imageSelectionSnapshot?: Record<string, boolean>;
  /** Socket subscriptions persisted with the conversation. */
  subscriptions?: ConversationSubscription[];
  /** Creation timestamp in milliseconds, when persisted. */
  createdAt?: number;
  /** Last mutation timestamp in milliseconds, when persisted. */
  updatedAt?: number;
  /** Stored context-usage percentage used by the sidebar. */
  contextUsagePercent?: string | null;
  /** Durable per-conversation topic-drift suggestion state. */
  topicDrift?: ConversationTopicDriftState;
  /** Persisted tombstones preventing stale request recreation. */
  discardedRequestIds?: string[];
}

/**
 * Serialized HTTP mirror of ConversationSnapshot in the server's persistence
 * service types. Server Date values arrive as ISO strings.
 */
export interface ConversationSnapshot {
  /** Client record identifier when already known by the server. */
  id?: string;
  /** Server-owned persistent conversation identifier. */
  conversationId: string;
  /** Display title, including an explicit null from older records. */
  title?: string | null;
  /** Serialized last-mutation timestamp. */
  updatedAt?: string;
  /** Whether the conversation is temporary or persistent. */
  type?: ConversationType;
  /** Socket event associated with the conversation. */
  event?: string;
  /** Socket room associated with the conversation. */
  roomId?: string;
  /** Serialized context-window size selected for the conversation. */
  numCtx?: string;
  /** Whether the conversation requests streaming responses. */
  stream?: boolean;
  /** Whether autonomous post-research Obsidian curation is permitted. */
  obsidianAutoSave?: boolean;
  /** Vault-relative path of the explicitly adopted working note. */
  obsidianWorkingNotePath?: string;
  /** Stable root folder restored with the lightweight snapshot. */
  obsidianConversationFolder?: string;
  /** Socket subscriptions restored with the lightweight snapshot. */
  subscriptions?: ConversationSubscription[];
  /** Stored context-usage percentage displayed without full hydration. */
  contextUsagePercent?: string | null;
}

/**
 * HTTP input for transactionally pruning a pair from every conversation
 * snapshot. Exchange IDs also cover legacy exchanges without request IDs.
 */
export interface ConversationPairPruneRequest {
  /** Harness session that owns the conversation. */
  sessionId: string;
  /** Server-owned persistent conversation identifier. */
  conversationId: string;
  /** Request ID shared by the pair, when the legacy records have one. */
  requestId?: string;
  /** Request ID under which the pruned current snapshot is upserted. */
  latestRequestId: string;
  /** Exact exchange IDs removed by the user-facing paired deletion. */
  exchangeIds: string[];
  /** Current conversation content with the pair already removed. */
  content: ConversationContent;
}

/**
 * Serialized HTTP mirror of MergedConversation in the server's persistence
 * service types, combining sidebar metadata with the full stored content.
 */
export interface MergedConversation {
  /** Harness session that owns the conversation. */
  sessionId: string;
  /** Server-owned persistent conversation identifier. */
  conversationId: string;
  /** Latest request identifier used to restore streaming correlation. */
  latestRequestId?: string;
  /** Display title, including an explicit null from older records. */
  title?: string | null;
  /** Full conversation content returned by the persistence endpoint. */
  content: ConversationContent;
  /** Serialized last-mutation timestamp. */
  updatedAt?: string;
}
