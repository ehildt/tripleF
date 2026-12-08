import type { IntentResult } from '@triplef/agent/schemas';
import type { ToolResult } from '@triplef/ai-sdk';

import type { ToolExecutionEventHandler } from '../../helpers/execute/wrap-tools-with-execution-events.helper.types.js';
import type { HarnessContext } from '../../services/context/harness-context.types.js';

/** Input for optional post-research vault curation. */
export type CurateObsidianParams = {
  /** Request context supplying vault filters, messages, and cancellation. */
  ctx: HarnessContext;
  /** Validated interpretation containing explicit vault operations. */
  intent: IntentResult;
  /** Research results used to ground curation and working-note resolution. */
  researchResults: ToolResult[];
  /** Client notification callback for curation tool lifecycle events. */
  onToolEvent?: ToolExecutionEventHandler;
};

/** Structured curation output; generated prose is intentionally discarded. */
export type ObsidianCurationResult = {
  /** Successful structured results produced by the curation wave. */
  toolResults: ToolResult[];
  /** Input tokens consumed by curation. */
  inputTokens: number;
  /** Output tokens consumed by curation. */
  outputTokens: number;
  /** Bounded no-write clarification requested by the curation model. */
  clarification?: string;
  /** Changed, cleared, or unchanged working-note binding for this turn. */
  workingNotePath?: string | null;
  /** Newly established conversation root; existing bindings are never replaced. */
  conversationFolder?: string;
};
