import type { IntentResult, VariantName } from '@triplef/agent/schemas';
import type { ToolResult } from '@triplef/ai-sdk';

import type { ImagePlanPreparation } from '../../domains/vision/image-plan-execution.service.types.js';
import type { ChartDataHandler } from '../../helpers/execute/wrap-tools-with-chart-streaming.helper.types.js';
import type { ToolExecutionEventHandler } from '../../helpers/execute/wrap-tools-with-execution-events.helper.types.js';
import type { HarnessContext } from '../context/harness-context.types.js';

/** Input for the confined pre-isolation global tool/model bridge. */
export interface LegacyToolExecutionParams {
  /** Request context supplying history, model, scope, and cancellation. */
  readonly ctx: HarnessContext;
  /** Validated interpretation containing the temporary legacy tool selection. */
  readonly intent: IntentResult;
  /** Prepared images and variants whose request tools may be offered. */
  readonly images: ImagePlanPreparation;
  /** Client notification callback for tool lifecycle events. */
  readonly onToolEvent?: ToolExecutionEventHandler;
  /** Client callback for chart data stripped from model-visible results. */
  readonly onChartData?: ChartDataHandler;
}

/** Raw global execution results retained until isolated domain execution replaces them. */
export interface LegacyToolExecutionResult {
  /** Raw tool results retained for auto-fetch, curation, and sanitization. */
  readonly toolResults: ToolResult[];
  /** Enabled variants requested by variant tools during execution. */
  readonly toolRequestedVariants: VariantName[];
  /** Input tokens used by the primary call and mandatory completion. */
  readonly inputTokens: number;
  /** Output tokens used by the primary call and mandatory completion. */
  readonly outputTokens: number;
}
