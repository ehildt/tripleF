import type { GenerateTextOnStepEndCallback } from 'ai';

import type { ToolResult } from '../types/ai-sdk-params.types.ts';

/** Mutable result collection and matching SDK step callback for one model call. */
export interface ToolResultCollector {
  /** Results captured in model-step order. */
  readonly results: ToolResult[];
  /** Callback supplied to the SDK's onStepEnd option. */
  readonly onStepEnd: GenerateTextOnStepEndCallback;
}
