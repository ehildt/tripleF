import type { ToolResult } from '@triplef/ai-sdk';

/** Inputs for adopting the first confirmed conversation-root folder. */
export interface ResolveObsidianConversationFolderOptions {
  /** Research and curation results available after the write wave. */
  toolResults: ToolResult[];
  /** Existing folder binding; when present, no replacement is emitted. */
  currentFolder?: string;
  /** Configured integration root that must contain the conversation folder. */
  defaultFolder: string;
  /** Exact identifier required as the new root folder's suffix. */
  conversationId?: string;
}

/** Metadata returned by the agent's marked conversation-root create call. */
export interface ObsidianConversationFolderResult {
  /** Whether this result represents a newly created note. */
  created?: boolean;
  /** Create-only collision confirming that the marked root already exists. */
  code?: string;
  /** Parent folder reported by the marked root-note create. */
  conversationFolder?: string;
}
