import type { IntentResult } from '@triplef/agent/schemas';
import type { ToolResult } from '@triplef/ai-sdk';

import type { ExecutedImages } from '../../domains/vision/image-plan-execution.service.types.js';
import type { ChartDataHandler } from '../../helpers/execute/wrap-tools-with-chart-streaming.helper.types.js';
import type { ToolExecutionEventHandler } from '../../helpers/execute/wrap-tools-with-execution-events.helper.types.js';
import type { HarnessContext } from '../context/harness-context.types.js';

/** Input for one complete execute-phase workflow. */
export type ExecuteWorkflowParams = {
  /** Mutable harness context consumed by the execute-phase domain services. */
  ctx: HarnessContext;
  /** Interpret output validated by the execute step before dispatch. */
  intent: IntentResult;
  /** Client notification callback for tool lifecycle events. */
  onToolEvent?: ToolExecutionEventHandler;
  /** Client callback for chart data emitted during research. */
  onChartData?: ChartDataHandler;
};

/** Fully composed execute-phase output consumed by the step boundary. */
export type ExecuteWorkflowResult = ExecutedImages & {
  /** Raw research and curation results retained for the sanitize phase. */
  toolResults: ToolResult[];
  /** Total execute-phase input tokens, omitted when none were reported. */
  inputTokens?: number;
  /** Total execute-phase output tokens, omitted when none were reported. */
  outputTokens?: number;
  /** Present only when an explicit vault operation changes or clears the binding. */
  obsidianWorkingNotePath?: string | null;
  /** Newly confirmed conversation root emitted once for client persistence. */
  obsidianConversationFolder?: string;
  /** Bounded no-write clarification requested by curation. */
  obsidianClarification?: string;
};
