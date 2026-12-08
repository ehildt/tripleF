import type { ToolResult } from '@triplef/ai-sdk';

/** Inputs for authoritative Obsidian operation and clarification context. */
export interface BuildObsidianContextMessagesParams {
  /** Sanitized tool results from the current request. */
  toolResults: ToolResult[];
  /** Optional model-drafted target ambiguity supplied as untrusted data. */
  clarification?: string;
}
