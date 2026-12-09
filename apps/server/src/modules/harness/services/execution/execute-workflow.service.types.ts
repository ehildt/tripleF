import type { DomainOutputEvent } from '@triplef/agent/schemas';
import type { ToolResult } from '@triplef/ai-sdk';

import type { ExecutedImages } from '../../domains/vision/image-plan-execution.service.types.js';
import type { ChartDataHandler } from '../../helpers/execute/wrap-tools-with-chart-streaming.helper.types.js';
import type { ToolExecutionEventHandler } from '../../helpers/execute/wrap-tools-with-execution-events.helper.types.js';
import type { HarnessContext } from '../context/harness-context.types.js';

import type { HarnessDomainResult } from './domain-result.model.js';

/** Input for one complete request-local explicit-domain pipeline. */
export type ExecuteWorkflowParams = {
  /** Mutable parent context owned by the execute phase. */
  ctx: HarnessContext;
  /** Client notification callback for tool lifecycle events. */
  onToolEvent?: ToolExecutionEventHandler;
  /** Client callback for chart data emitted during Finance execution. */
  onChartData?: ChartDataHandler;
};

/** Fully composed execute-phase output consumed by the step boundary. */
export type ExecuteWorkflowResult = ExecutedImages & {
  /** Successful required results in selected-plan order. */
  domainResults: HarnessDomainResult[];
  /** Reference-only output events; no durable publication has occurred. */
  domainEvents: DomainOutputEvent[];
  /** Raw required-unit results retained for one parent sanitize pass. */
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
  /** Validated image-task JSON packaged by the parent response step. */
  visionContent?: string;
  /** Guarded image-task data packaged by the parent response step. */
  visionData?: Record<string, unknown>;
};
