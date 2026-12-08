import type { InputMessage } from '@triplef/ai-sdk';
import type { ToolSet } from 'ai';

import type { HarnessContext } from '../context/harness-context.types.js';

/** Parameters for one bounded model call with an explicit tool set. */
export type ToolModelCallParams = {
  /** Request context supplying the model, provider options, and cancellation. */
  ctx: HarnessContext;
  /** Messages supplied to this model call. */
  messages: InputMessage[];
  /** Tools available to the model. */
  tools: ToolSet;
  /** Maximum model/tool rounds; omit for a single round. */
  maxSteps?: number;
  /** Optional AI SDK active-tool allowlist matching the selected tools. */
  activeTools?: string[];
  /** Optional AI SDK tool concurrency; 1 enforces sequential execution. */
  toolCallConcurrency?: number;
  /** Whether classifier-selected tools require an initial tool call. */
  hasMandatoryTools: boolean;
  /** Harness phase attached to fallback log entries. */
  logStep: 'execute' | 'obsidian';
};
