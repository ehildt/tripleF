import type { ToolResult } from '@triplef/ai-sdk';

import type { ToolExecutionEventHandler } from '../../helpers/execute/wrap-tools-with-execution-events.helper.types.js';
import type { DomainUnitContext } from '../registry/domain-unit-context.model.js';

/** One completed or failed deterministic webFetch invocation. */
export interface FetchUrlOutcome {
  /** Source URL used for the invocation and failure log. */
  url: string;
  /** Successful tool result retained for sanitize. */
  result?: unknown;
  /** Normalized execution failure, logged without failing the batch. */
  error?: Error;
}

/** Input for deterministic fetching of selected search-result pages. */
export type FetchSearchResultPagesParams = {
  /** Isolated Research unit supplying cancellation and log correlation. */
  ctx: DomainUnitContext;
  /** Tools actually called by the model, not every tool available to the unit. */
  executedTools: readonly string[];
  /** Research results from which eligible page URLs are collected. */
  toolResults: ToolResult[];
  /** Client notification callback for deterministic webFetch executions. */
  onToolEvent?: ToolExecutionEventHandler;
};
