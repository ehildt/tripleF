import type { IntentResult, VariantName } from '@triplef/agent/schemas';
import type { ToolResult } from '@triplef/ai-sdk';

import type { ChartDataHandler } from '../../helpers/execute/wrap-tools-with-chart-streaming.helper.types.js';
import type { ToolExecutionEventHandler } from '../../helpers/execute/wrap-tools-with-execution-events.helper.types.js';
import type { HarnessContext } from '../context/harness-context.types.js';
import type { ImagePlanPreparation } from '../vision/image-plan-execution.service.types.js';

/** Input for the execute phase's non-curation research wave. */
export type ResearchExecutionParams = {
  /** Request context supplying history, model, scope, and cancellation. */
  ctx: HarnessContext;
  /** Validated interpretation containing classifier-selected tools. */
  intent: IntentResult;
  /** Prepared images and the variants whose request tools may be offered. */
  images: ImagePlanPreparation;
  /** Client notification callback for tool lifecycle events. */
  onToolEvent?: ToolExecutionEventHandler;
  /** Client callback for chart data stripped from model-visible results. */
  onChartData?: ChartDataHandler;
};

/** Research results and model-driven additions to the image variant plan. */
export type ResearchExecutionResult = {
  /** Raw tool results retained for curation and sanitization. */
  toolResults: ToolResult[];
  /** Enabled variants requested by variant tools during research. */
  toolRequestedVariants: VariantName[];
  /** Input tokens used by the primary call and mandatory completion. */
  inputTokens: number;
  /** Output tokens used by the primary call and mandatory completion. */
  outputTokens: number;
};
