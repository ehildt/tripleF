import type { AssistantToolResult } from './serper-api.model';
import type { SocketEvent } from './socket-event.model';

/** Path-only working-note binding emitted after an explicit vault operation. */
export interface AssistantObsidianWorkingNoteData {
  /** Conversation whose working-note binding changed, when supplied. */
  conversationId?: string;
  /** Vault-relative note path, or null when the binding is cleared. */
  path: string | null;
}

/** Newly confirmed conversation-root folder emitted after its root-note write. */
export interface AssistantObsidianConversationFolderData {
  /** Conversation whose folder was established, when supplied. */
  conversationId?: string;
  /** Stable vault-relative folder path. */
  path: string;
}

/** Progress descriptor for the current harness step (`harness:activity`). */
export interface AssistantActivityData {
  /** Stable activity key used to select the localized label. */
  key: string;
  /** Response template active for this activity, when known. */
  template?: string;
  /** Response language used to localize the activity, when known. */
  language?: string;
}

/**
 * A streamed token chunk (`harness:delta`). `channel` distinguishes the
 * thinking stream (`reasoning`) from the response stream (`content`).
 */
export interface AssistantDeltaData {
  /** Stream to which this text chunk belongs. */
  channel: 'content' | 'reasoning';
  /** Token text appended to the selected stream. */
  text: string;
  /** Response template active for this delta, when known. */
  template?: string;
  /** Response language associated with this delta, when known. */
  language?: string;
  /** Response-gallery image references accompanying a content delta. */
  images?: Array<Record<string, string>>;
}

/** One executed tool call's lifecycle (`harness:tool-call`). */
export interface AssistantToolCallData {
  /** Tool name reported by the harness. */
  name: string;
  /** Category used to group related parallel tool activity. */
  category?: string;
  /** Query or source text supplied to the tool. */
  query?: string;
  /** Original tool input retained for consumers that need full arguments. */
  input?: unknown;
  /** Current lifecycle status reported for this invocation. */
  status: string;
  /** Response template active for this tool call, when known. */
  template?: string;
  /** Response language associated with this tool call, when known. */
  language?: string;
}

/** Chart series streamed right after an EODHD tool runs (`harness:chart`). */
export interface AssistantChartData {
  /** Name of the tool that produced the chart series. */
  toolName: string;
  /** Tool-specific chart payload consumed by the matching chart component. */
  data: unknown;
  /** Response template associated with the chart, when known. */
  template?: string;
}

/** Response upload metadata emitted with `harness:completed`. */
export interface AssistantResponseMetadata {
  /** Original upload display name; malformed entries may omit it. */
  name?: string;
  /** Object hash used to reuse the upload; malformed entries may omit it. */
  hash?: string;
  /** Original upload size in bytes when supplied by the producer. */
  size?: number;
  /** Storage origin used to classify local and cloud uploads. */
  source?: string;
  /** Media variant; missing values are treated as original for compatibility. */
  variant?: string;
}

interface AssistantTokenUsage {
  /** Cumulative prompt tokens reported for the completed turn. */
  promptEvalCount?: number;
  /** Response tokens reported for the completed turn. */
  evalCount?: number;
}

/**
 * The terminal harness result (`harness:completed`). `result` is the
 * authoritative final text/JSON; `data` is the validated structured payload;
 * `usage` carries the Ollama token tallies.
 */
export interface AssistantConversationTitleActionData {
  type: 'set' | 'regenerate';
  title: string;
}

export interface AssistantTopicDriftData {
  title: string;
  topic: string;
}

export interface AssistantConversationCompletionData {
  sourceTitle: string;
  initialTitle?: string;
  titleAction?: AssistantConversationTitleActionData;
  topicDrift?: AssistantTopicDriftData;
}

export interface AssistantCompletedData {
  /** Response template that produced the terminal result. */
  template: string;
  /** Authoritative final response text or serialized JSON. */
  result?: string;
  /** Validated structured payload associated with the response template. */
  data?: Record<string, unknown>;
  /** Response-gallery image references emitted with the final result. */
  images?: Array<Record<string, string>>;
  /** Structured results collected from executed tools. */
  toolResults?: AssistantToolResult[];
  /** Upload metadata used to restore response attachments. */
  meta?: AssistantResponseMetadata[];
  /** Original prompt echoed by the harness when supplied. */
  prompt?: string;
  /** Token accounting reported for the completed turn. */
  usage?: AssistantTokenUsage;
  /** Policy-filtered title and topic metadata for this completed request. */
  conversation?: AssistantConversationCompletionData;
}

/** A terminal harness failure (`harness:failed`). */
export interface AssistantFailedData {
  /** Human-readable or upstream failure reason. */
  reason: string;
}

/** Ack for a `cancel` command (`harness:cancelled`, kind `reply`). */
export interface AssistantCancelledData {
  /** Whether the harness acknowledged successful cancellation. */
  success: boolean;
}

/** Discriminated harness bus envelope keyed on `type`. */
export type AssistantSocketEvent =
  | (SocketEvent<AssistantActivityData> & { type: 'harness:activity' })
  | (SocketEvent<AssistantDeltaData> & { type: 'harness:delta' })
  | (SocketEvent<AssistantToolCallData> & { type: 'harness:tool-call' })
  | (SocketEvent<AssistantObsidianWorkingNoteData> & {
      type: 'harness:obsidian-working-note';
    })
  | (SocketEvent<AssistantObsidianConversationFolderData> & {
      type: 'harness:obsidian-conversation-folder';
    })
  | (SocketEvent<AssistantChartData> & { type: 'harness:chart' })
  | (SocketEvent<AssistantCompletedData> & { type: 'harness:completed' })
  | (SocketEvent<AssistantFailedData> & { type: 'harness:failed' })
  | (SocketEvent<AssistantCancelledData> & { type: 'harness:cancelled' });

/** Harness envelope type emitted on a conversation's socket channel. */
export type AssistantEventType = AssistantSocketEvent['type'];
