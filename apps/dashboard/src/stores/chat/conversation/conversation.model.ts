import type { AssistantActivityDescriptor } from '@/types/activity.model';
import type { AssistantResponseData } from '@/types/assistant-response-data.model';
import type {
  ConversationMetadataDocument,
  ConversationMetadataImage,
} from '@/types/form-query-params.model';

export interface SavedFileInfo {
  /** Original filename retained for the conversation attachment list. */
  name: string;
  /** File size in bytes. */
  size: number;
  /** MIME type reported for the file. */
  type: string;
}

export interface UploadedImage {
  /** Original image filename. */
  name: string;
  /** Content hash used to reference the uploaded image. */
  hash: string;
  /** Upload timestamp in milliseconds. */
  uploadedAt: number;
  /** Image size in bytes when supplied by the upload flow. */
  size?: number;
  /** Whether the image is selected for the next prompt. */
  selected?: boolean;
  /** Conversation that owns the uploaded image. */
  conversationId: string;
  /** Whether the image came from local or cloud storage. */
  source?: 'local' | 'cloud';
  /** Hash of the source pdf this page image was rendered from (pdf pages only). */
  parentHash?: string;
  /** Display name of the source pdf (pdf pages only). */
  parentName?: string;
  /** 1-based page number within the source pdf (pdf pages only). */
  page?: number;
}

/** A document attached to a conversation. The server converts it (pdf →
 * page images, other documents → extracted text); the client only keeps the
 * reference for preview and cross-turn re-injection by hash. */
export interface UploadedDocument {
  /** Original document filename. */
  name: string;
  /** Content hash used to reference the uploaded document. */
  hash: string;
  /** MIME type of the original file (server picks the converter from it). */
  type: string;
  /** Upload timestamp in milliseconds. */
  uploadedAt: number;
  /** Document size in bytes when supplied by the upload flow. */
  size?: number;
  /** Whether the document is selected for the next prompt. */
  selected?: boolean;
  /** Conversation that owns the uploaded document. */
  conversationId: string;
}

/** One tool invocation tracked while an assistant exchange is streaming. */
interface ExchangeToolCall {
  /** Tool name reported by the harness. */
  name: string;
  /** Category used to group related parallel tool activity. */
  category?: string;
  /** Query or source text supplied to the tool. */
  query?: string;
  /** Current lifecycle status reported for this invocation. */
  status: string;
}

export interface Exchange {
  /** Unique exchange identifier. */
  id: string;
  /** Whether the user or assistant produced this exchange. */
  role: 'user' | 'assistant';
  /** Primary prompt or response content rendered for the exchange. */
  content: string;
  /** Request identifier correlating user and assistant exchanges. */
  requestId?: string;
  /** Current lifecycle state of the exchange. */
  status: 'pending' | 'streaming' | 'done' | 'error';
  /** Exchange creation timestamp in milliseconds. */
  timestamp: number;
  /** Model used for the assistant response. */
  model?: string;
  /** Socket event associated with the request. */
  event?: string;
  /** Socket room associated with the request. */
  roomId?: string;
  /** Server conversation identifier, when already assigned. */
  conversationId?: string;
  /** Cumulative input tokens reported by Ollama for this turn. */
  promptEvalCount?: number;
  /** Output tokens generated for this response. */
  evalCount?: number;
  /** Non-cumulative inputs added by this turn for exclusion accounting. */
  inputTokenDelta?: number;
  /** Currently running tool calls tracked individually for parallel activity. */
  toolCalls?: ExchangeToolCall[];
  /** Structured activity descriptor localized in the response language. */
  activity?: AssistantActivityDescriptor;
  /** Language selected by the model for its response and activity labels. */
  activityLanguage?: string;
  /** Streamed reasoning text shown separately from the response. */
  reasoning?: string;
  /** Whether the exchange is included in subsequent model context. */
  included?: boolean;
  /** Request ids consolidated into this exchange pair. */
  mergeOrigin?: string[];
  /** Request id of the merge that consumed this source exchange. */
  mergedInto?: string;
  /** Images uploaded with or referenced by this prompt. */
  images?: ConversationMetadataImage[];
  /** Documents attached to this prompt for preview and model context. */
  documents?: ConversationMetadataDocument[];
  /** Response template identifier selected by the harness. */
  responseTemplate?: string;
  /** Structured response payload associated with the template. */
  responseData?: AssistantResponseData;
  /** Streamed response text accumulated independently of structured data. */
  text?: string;
  /** Chart data streamed from EODHD tools, keyed by tool name. */
  chartData?: Record<string, unknown>;
  /** True once response streaming begins and charts may be revealed. */
  revealCharts?: boolean;
}

export interface ConversationSubscription {
  /** Socket event to which the conversation is subscribed. */
  event: string;
  /** Socket room associated with the subscription. */
  roomId: string;
}

export type ConversationType = 'temporary' | 'persistent';

export type TopicDriftSuggestionStatus =
  'pending' | 'dismissed' | 'renamed' | 'forked';

/** One confirmation-only topic-change suggestion owned by a conversation. */
export interface TopicDriftSuggestion {
  /** Stable identity derived from the triggering harness request. */
  id: string;
  /** Application-derived semantic identity used for repeat suppression. */
  fingerprint: string;
  /** Proposed title for the new topic. */
  title: string;
  /** Short model-authored new-topic description used by the fingerprint. */
  topic: string;
  /** Title captured before the triggering turn. */
  sourceTitle: string;
  /** Harness request that produced the suggestion. */
  requestId: string;
  /** Assistant exchange associated with the completed triggering turn. */
  exchangeId: string;
  /** Creation timestamp in milliseconds. */
  createdAt: number;
  /** Current resolution state; only pending entries are visible. */
  status: TopicDriftSuggestionStatus;
  /** Resolution timestamp in milliseconds, once settled. */
  resolvedAt?: number;
  /** Stable target ID reserved before forking, used to resume after failure. */
  forkedConversationId?: string;
}

/** Durable per-conversation drift state with bounded repeat suppression. */
export interface ConversationTopicDriftState {
  /** Latest suggestion, retained after resolution to reject stale reopening. */
  suggestion?: TopicDriftSuggestion;
  /** Recently dismissed semantic fingerprints, capped by the workflow owner. */
  dismissedFingerprints: string[];
}

export type TemporaryRetentionState =
  'active' | 'warning' | 'locked' | 'prunable';

export interface Conversation {
  /** Client-owned conversation key used by stores and component state. */
  id: string;
  /** Display title shown in conversation lists. */
  title: string;
  /** User and assistant exchanges belonging to the conversation. */
  exchanges: Exchange[];
  /** Metadata for files selected or uploaded during the conversation. */
  savedFileInfos: SavedFileInfo[];
  /** Uploaded images available to the conversation. */
  uploadedImages: UploadedImage[];
  /** Uploaded documents available to the conversation. */
  uploadedDocuments: UploadedDocument[];
  /** Last known image-selection state keyed by image hash. */
  imageSelectionSnapshot: Record<string, boolean>;
  /** Server-owned persistent conversation identifier. */
  conversationId: string;
  /** Selected model name, or an empty string when no model is selected. */
  model: string;
  /** Selected context size serialized for request and persistence contracts. */
  numCtx: string;
  /** Selected model thinking level. */
  think: string;
  /** Socket event used by the conversation. */
  event: string;
  /** Socket room used by the conversation. */
  roomId: string;
  /** Whether responses use streaming transport. */
  stream: boolean;
  /** Per-conversation permission for autonomous post-research curation. */
  obsidianAutoSave: boolean;
  /** Explicitly adopted working note; path only, never content or revision. */
  obsidianWorkingNotePath?: string;
  /** Stable model-named, conversation-id-suffixed root for this conversation. */
  obsidianConversationFolder?: string;
  /** Socket subscriptions owned by the conversation. */
  subscriptions: ConversationSubscription[];
  /** Whether the conversation is temporary or persistent. */
  type: ConversationType;
  /** Optional background task identifier associated with the conversation. */
  task?: string;
  /** Creation timestamp in milliseconds. */
  createdAt: number;
  /** Last mutation timestamp in milliseconds. */
  updatedAt: number;
  /** Browser-local temporary expiry, including explicit extensions. */
  expiresAt?: number;
  /** Browser-local end of the recovery period after expiry. */
  graceExpiresAt?: number;
  /** Stored context-usage percentage recalculated as prompt state changes. */
  contextUsagePercent?: string | null;
  /** Client-only flag indicating that full server content has been hydrated. */
  loaded: boolean;
  /** Pending and recently dismissed topic-drift notifications. */
  topicDrift?: ConversationTopicDriftState;
  /** Request IDs whose late events must never recreate deleted turns. */
  discardedRequestIds?: string[];
}

export interface PersistedConversation {
  /** Persisted client conversation key. */
  id: string;
  /** Persisted display title. */
  title: string;
  /** Persisted user and assistant exchanges. */
  exchanges: Exchange[];
  /** Persisted attachment metadata. */
  savedFileInfos: SavedFileInfo[];
  /** Persisted uploaded-image references. */
  uploadedImages: UploadedImage[];
  /** Persisted uploaded-document references. */
  uploadedDocuments: UploadedDocument[];
  /** Optional image-selection snapshot omitted by older records. */
  imageSelectionSnapshot?: Record<string, boolean>;
  /** Server-owned persistent conversation identifier. */
  conversationId: string;
  /** Persisted selected model name. */
  model: string;
  /** Persisted serialized context size. */
  numCtx: string;
  /** Persisted model thinking level. */
  think: string;
  /** Persisted socket event. */
  event: string;
  /** Persisted socket room. */
  roomId: string;
  /** Persisted streaming preference. */
  stream: boolean;
  /** Optional on old persisted records; hydration defaults it to false. */
  obsidianAutoSave?: boolean;
  /** Explicit working-note path persisted when one has been adopted. */
  obsidianWorkingNotePath?: string;
  /** Conversation root folder persisted after its first confirmed root note. */
  obsidianConversationFolder?: string;
  /** Optional persisted socket subscriptions. */
  subscriptions?: ConversationSubscription[];
  /** Whether the persisted conversation is temporary or persistent. */
  type: ConversationType;
  /** Optional persisted background task identifier. */
  task?: string;
  /** Persisted creation timestamp in milliseconds. */
  createdAt: number;
  /** Persisted last-mutation timestamp in milliseconds. */
  updatedAt: number;
  /** Browser-local temporary expiry, including explicit extensions. */
  expiresAt?: number;
  /** Browser-local end of the recovery period after expiry. */
  graceExpiresAt?: number;
  /** Persisted context-usage percentage, when already calculated. */
  contextUsagePercent?: string | null;
  /** Pending and recently dismissed topic-drift notifications. */
  topicDrift?: ConversationTopicDriftState;
  /** Persisted tombstones for deleted, retried, or cancelled request IDs. */
  discardedRequestIds?: string[];
}
