/** Image reference carried in conversation metadata. */
export interface ConversationMetadataImage {
  /** Original image filename shown in the prompt bubble. */
  name: string;
  /** Object-storage hash used to retrieve the uploaded image. */
  hash: string;
}

/**
 * A document attached to a prompt (docx/pptx/txt/…): the bubble tile shows
 * the name, and the extracted text travels in the prompt itself.
 */
export interface ConversationMetadataDocument {
  /** Original document filename shown in the prompt bubble. */
  name: string;
  /** Object-storage hash used to retrieve the uploaded document. */
  hash: string;
  /** MIME type of the original file, used by the server to select a converter. */
  type?: string;
}

/**
 * Merge-request payload carried through sessionMetadata: the request ids of
 * the exchanges the user selected to consolidate into one unified response.
 */
export interface ConversationMetadataMerge {
  /** Request ids whose exchanges should be consolidated. */
  fromRequestIds: string[];
}

/** Attachment and merge metadata serialized into the sessionMetadata parameter. */
export interface ConversationMetadata {
  /** Previously uploaded image references available to the request. */
  images?: ConversationMetadataImage[];
  /**
   * Original files (pdf/docx/pptx/txt) uploaded for preview; the server stores
   * them in object storage but never sends the original bytes to the model.
   */
  originals?: ConversationMetadataDocument[];
  /** Optional exchange-consolidation request carried with the prompt. */
  merge?: ConversationMetadataMerge;
}

/**
 * Options used to build the server's HarnessStreamQueryDto query string.
 * conversationMetadata is JSON-encoded into the DTO's sessionMetadata field.
 */
export interface FormQueryOptions {
  /** Client-generated identifier correlating the request and response. */
  requestId: string;
  /** Harness session used to scope uploads and user context. */
  sessionId: string;
  /**
   * Memory partition override; empty or undefined uses the session id as the
   * partition.
   */
  memoryPartition?: string;
  /**
   * Memory cognition override; empty or undefined uses the memory partition as
   * the cognition space.
   */
  memoryCognition?: string;
  /** Server conversation identifier, once persistence has assigned one. */
  conversationId?: string;
  /** Display title captured before the current request adds its turn. */
  conversationTitle?: string;
  /** Whether the conversation had no exchanges before this request. */
  conversationFirstTurn?: boolean;
  /** Whether this request replays a failed turn and must omit metadata. */
  conversationRetry?: boolean;
  /** Socket.IO room used for asynchronous response events. */
  roomId: string;
  /** Whether partial responses should stream over Socket.IO. */
  stream: boolean;
  /** Socket.IO event name on which responses are received. */
  event: string;
  /** Serialized maximum token context available to the model. */
  numCtx: string;
  /** Thinking or reasoning level requested from the model. */
  think: string;
  /** Per-conversation permission for autonomous post-research curation. */
  obsidianAutoSave?: boolean;
  /** Vault-relative Markdown working note explicitly adopted by the conversation. */
  obsidianWorkingNotePath?: string;
  /** Stable root folder dedicated to notes created for this conversation. */
  obsidianConversationFolder?: string;
  /** Whether this request includes newly uploaded image files. */
  hasNewImages?: boolean;
  /** Attachment and merge metadata, or an explicit null for empty metadata. */
  conversationMetadata?: ConversationMetadata | null;
  /** Active UI locale, browser-detected or user-selected, such as `de`. */
  language?: string;
}
