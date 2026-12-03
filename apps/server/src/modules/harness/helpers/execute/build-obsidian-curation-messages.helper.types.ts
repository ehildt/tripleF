import type { IntentResult } from '@triplef/agent/schemas';
import type { InputMessage, ToolResult } from '@triplef/ai-sdk';

/** Inputs for the isolated post-research Obsidian curation model call. */
export interface BuildObsidianCurationMessagesParams {
  /** Conversation messages available for history selection. */
  messages: InputMessage[];
  /** Classified intent controlling template, tools, and context summary. */
  intent: IntentResult;
  /** Completed research results serialized as bounded model context. */
  toolResults: ToolResult[];
  /** Whether the conversation permits autonomous create/update curation. */
  autoSave: boolean;
  /** Vault-relative working note explicitly adopted by the conversation. */
  workingNotePath?: string;
  /** Default integration root beneath which new conversation folders are created. */
  defaultFolder: string;
  /** Exact identifier suffixed to the first conversation root folder. */
  conversationId?: string;
  /** Previously confirmed conversation folder, if one has been established. */
  conversationFolder?: string;
}
