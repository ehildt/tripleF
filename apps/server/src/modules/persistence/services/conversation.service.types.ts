/** One persisted harness turn read from the conversation ledger. */
export interface ConversationTurn {
  /** Harness session that owns the turn. */
  sessionId: string;
  /** Server-owned conversation identifier. */
  conversationId: string;
  /** Request identifier that produced the turn. */
  requestId: string;
  /** Display title captured with the turn, when available. */
  title?: string;
  /** Serialized conversation content associated with the turn. */
  content: Record<string, unknown>;
}

/** Input for removing one logical pair from every persisted snapshot. */
export interface ConversationPairPrune {
  /** Harness session that owns the conversation. */
  sessionId: string;
  /** Server-owned conversation identifier. */
  conversationId: string;
  /** Request shared by the pair; omitted for legacy exchanges without one. */
  requestId?: string;
  /** Request key under which the pruned current snapshot is upserted. */
  latestRequestId: string;
  /** Exact exchange IDs removed from current and historical snapshots. */
  exchangeIds: string[];
  /** Display title captured with the current snapshot, when available. */
  title?: string;
  /** Current serialized conversation content. */
  content: Record<string, unknown>;
}

/** Socket subscription persisted with a conversation snapshot. */
interface ConversationSubscription {
  /** Socket event to which the conversation is subscribed. */
  event: string;
  /** Socket room associated with the subscription. */
  roomId: string;
}

/** Lightweight sidebar projection assembled from the latest persisted turn. */
export interface ConversationSnapshot {
  /** Client record identifier when already known. */
  id?: string;
  /** Server-owned conversation identifier. */
  conversationId: string;
  /** Display title, including explicit null from older records. */
  title?: string | null;
  /** Last mutation time produced by persistence. */
  updatedAt?: Date;
  /** Whether the conversation is temporary or persistent. */
  type?: 'temporary' | 'persistent';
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
  /** Stable root folder containing notes created for this conversation. */
  obsidianConversationFolder?: string;
  /** Socket subscriptions restored with the snapshot. */
  subscriptions?: ConversationSubscription[];
  /** Stored context-usage percentage shown without full hydration. */
  contextUsagePercent?: string | null;
}

/** Full conversation content merged with its latest sidebar metadata. */
export interface MergedConversation {
  /** Harness session that owns the conversation. */
  sessionId: string;
  /** Server-owned conversation identifier. */
  conversationId: string;
  /** Latest request identifier used for streaming correlation. */
  latestRequestId?: string;
  /** Display title, including explicit null from older records. */
  title?: string | null;
  /** Full serialized conversation content. */
  content: Record<string, unknown>;
  /** Last mutation time produced by persistence. */
  updatedAt?: Date;
}
