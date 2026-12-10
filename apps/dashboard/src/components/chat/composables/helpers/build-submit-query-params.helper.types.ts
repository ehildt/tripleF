import type { ConversationMetadata } from '@/types/form-query-params.model';

export interface BuildSubmitQueryParamsOptions {
  /** Client request id correlating the response with the request. */
  requestId: string;
  /** Session id; empty when no conversation is active. */
  sessionId: string;
  /** Memory partition override (settings → system); empty = the session id is the partition. */
  memoryPartition: string;
  /** Cognition space override (settings → system); empty = cognition lives in the memory partition. */
  memoryCognition: string;
  /** Conversation id forwarded to the harness. */
  conversationId: string;
  /** Display title captured before the current request adds its turn. */
  conversationTitle?: string;
  /** Whether this is the conversation's genuine first turn. */
  conversationFirstTurn?: boolean;
  /** Whether this request replays a failed turn and must omit metadata. */
  conversationRetry?: boolean;
  /** Socket room the request belongs to. */
  roomId: string;
  /** Conversation stream setting; defaults to true. */
  stream?: boolean;
  /** Socket event name. */
  event: string;
  /** Conversation context size; empty lets the server use its default. */
  numCtx?: string;
  /** Conversation think level; defaults to 'medium'. */
  think?: string;
  /** Per-conversation autonomous Obsidian permission; defaults to false. */
  obsidianAutoSave?: boolean;
  /** Explicit working-note binding, if any. */
  obsidianWorkingNotePath?: string;
  /** Previously confirmed conversation root folder, if any. */
  obsidianConversationFolder?: string;
  /** Whether the request carries newly uploaded images. */
  hasNewImages: boolean;
  /** Conversation metadata (images/documents/merge) carried with the request. */
  conversationMetadata?: ConversationMetadata;
  /** Active UI locale, e.g. 'en'. */
  language: string;
}
