import type { ObsidianTask } from '@triplef/agent/schemas';
import type { ToolResult } from '@triplef/ai-sdk';

import type { ToolExecutionEventHandler } from '../../helpers/execute/wrap-tools-with-execution-events.helper.types.js';
import type { CompiledDomainUnit } from '../../helpers/planning/compile-domain-plan.helper.types.js';
import type { DomainUnitContext } from '../registry/domain-unit-context.model.js';

/** Input for one typed, explicitly granted vault execution unit. */
export type CurateObsidianParams = {
  /** Isolated unit state supplying messages, typed inputs, policy, and cancellation. */
  ctx: DomainUnitContext;
  /** Server-compiled Obsidian unit. */
  unit: CompiledDomainUnit;
  /** Validated operation categories granted to this unit. */
  task: ObsidianTask;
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
  /** Bounded no-write clarification requested by curation. */
  clarification?: string;
  /** Changed, cleared, or unchanged working-note binding for this turn. */
  workingNotePath?: string | null;
  /** Newly established conversation root; existing bindings are never replaced. */
  conversationFolder?: string;
};
