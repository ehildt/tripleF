import type { IntentResult } from '@triplef/agent/schemas';
import type { ToolResult } from '@triplef/ai-sdk';

import type { ToolExecutionEventHandler } from '../../helpers/execute/wrap-tools-with-execution-events.helper.types.js';
import type { HarnessContext } from '../../services/context/harness-context.types.js';

/** Input for deterministic fetching of selected search-result pages. */
export type FetchSearchResultPagesParams = {
  /** Request context supplying cancellation and log correlation. */
  ctx: HarnessContext;
  /** Research intent used to detect search and explicit fetch selection. */
  intent: IntentResult;
  /** Research results from which eligible page URLs are collected. */
  toolResults: ToolResult[];
  /** Client notification callback for deterministic webFetch executions. */
  onToolEvent?: ToolExecutionEventHandler;
};
