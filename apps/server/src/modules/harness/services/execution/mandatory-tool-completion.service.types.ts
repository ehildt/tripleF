import type { IntentResult } from '@triplef/agent/schemas';
import type { InputMessage, ToolResult } from '@triplef/ai-sdk';
import type { ToolSet } from 'ai';

import type { HarnessContext } from '../context/harness-context.types.js';

/** Input for recovering classifier-selected tools omitted by the model. */
export type CompleteMandatoryToolsParams = {
  /** Request context supplying the model, provider options, and cancellation. */
  ctx: HarnessContext;
  /** Research intent whose non-request tools are mandatory. */
  intent: IntentResult;
  /** Wrapped tools used by the primary research call. */
  tools: ToolSet;
  /** Results already produced by the primary research call. */
  existingResults: ToolResult[];
  /** Original research messages reused by the completion prompt. */
  executeMessages: InputMessage[];
};

/** Results and usage produced by mandatory-tool recovery. */
export type MandatoryToolCompletionResult = {
  /** Additional tool results produced by model or deterministic completion. */
  results: ToolResult[];
  /** Input tokens consumed by the model completion pass. */
  inputTokens: number;
  /** Output tokens consumed by the model completion pass. */
  outputTokens: number;
};
