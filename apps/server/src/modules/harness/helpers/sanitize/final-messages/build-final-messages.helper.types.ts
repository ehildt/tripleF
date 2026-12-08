import type { ToolResult } from '@triplef/ai-sdk';

import type { CognitionContextResult } from '../../../domains/memory/cognition-context.service.types.js';
import type { SourceContextResult } from '../../../services/sanitize/source-context.service.types.js';

import type { FinalMessagesContext } from './final-message-context.model.js';

/** Inputs for one complete final-message assembly. */
export interface BuildFinalMessagesParams {
  /** Conversation and presentation-specific interpretation context. */
  ctx: FinalMessagesContext;
  /** Uploaded or generated image buffers attached to the latest user turn. */
  buffers: Buffer[];
  /** Sanitized tool results, including authoritative Obsidian operations. */
  toolResults: ToolResult[];
  /** Source-policy-approved media, citations, and supplemental context. */
  sources: SourceContextResult;
  /** Memory-owned profile and recalled cognition context. */
  cognition: CognitionContextResult;
}
