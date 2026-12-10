import type { InputMessage } from '@triplef/ai-sdk';

import type { SharpOptions } from '../../sharp/dtos/sharp-options.dto.js';

import type { Prompt } from './prompt.dto.js';

/** Harness job filters assembled from HarnessStreamQueryDto and multipart input. */
export type FastifyMultipartFilter = {
  /** Socket.IO room used for asynchronous response events. */
  roomId?: string;
  /** Whether partial responses should stream over Socket.IO. */
  stream: boolean;
  /** Ordered prompt messages supplied with the request. */
  prompt: Array<Prompt>;
  /** Client-generated identifier correlating the request and queued job. */
  requestId: string;
  /** Harness session used to scope uploads and user context. */
  sessionId?: string;
  /** Memory partition override; defaults to the session id when omitted. */
  memoryPartition?: string;
  /** Memory cognition override; defaults to the memory partition when omitted. */
  memoryCognition?: string;
  /** Conversation identifier used to scope stored uploads and context. */
  conversationId?: string;
  /** Display title captured before the current turn was seeded. */
  conversationTitle?: string;
  /** Whether this request is the conversation's genuine first turn. */
  conversationFirstTurn?: boolean;
  /** Whether this request replays a failed turn and must omit metadata. */
  conversationRetry?: boolean;
  /** Socket.IO event name on which responses are emitted. */
  event: string;
  /** Model selected for the harness request. */
  model: string;
  /** Maximum token context available to the model. */
  numCtx: number;
  /** Thinking mode requested from the model. */
  think: string | boolean;
  /** Per-conversation Obsidian autonomy; absent/false means explicit-only. */
  obsidianAutoSave?: boolean;
  /** Path-only working-note binding; never a note body or revision. */
  obsidianWorkingNotePath?: string;
  /** Stable model-named, conversation-id-suffixed root for nested notes. */
  obsidianConversationFolder?: string;
  /** Whether the request includes newly uploaded image files. */
  hasNewImages?: boolean;
  /** JSON-encoded attachment and merge metadata supplied by the client. */
  sessionMetadata?: string;
  /** Optional Sharp preprocessing settings applied to image uploads. */
  preprocessing?: SharpOptions;
  /** Prior input messages restored into the model conversation. */
  exchanges?: Array<InputMessage>;
  /** Optional Ollama keep-alive duration for model residency. */
  keepAlive?: string;
  /** ISO-639-1 code of the active UI locale, browser-detected or user-selected. */
  language?: string;
  /** Character cap for server-extracted document text, applied at submit time. */
  documentTextLimit?: number;
  /** Whether detected cluster summaries should augment the response context. */
  graphRag?: boolean;
};
