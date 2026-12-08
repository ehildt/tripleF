import type { IntentResult } from '@triplef/agent/schemas';
import type { InputMessage } from '@triplef/ai-sdk';

import type { SourcesConfig } from '../../../provider-overrides/configs/sources-config.adapter.js';
import type { StepHistorySelection } from '../history/select-step-history.helper.types.js';

/** History-selection accounting returned for response-step diagnostics. */
export interface HistorySelection {
  /** Whether the full transcript or derived query-focused history was selected. */
  mode: StepHistorySelection['mode'];
  /** Number of non-system messages retained for the response model. */
  keptCount: number;
  /** Number of non-system messages replaced by the derived context summary. */
  droppedCount: number;
}

/** Inputs for constructing the response model's system and context messages. */
export type BuildExecutionMessagesParams = {
  /** Root request identity used by downstream prompt diagnostics. */
  requestId: string;
  /** Validated response intent and legacy tool selection. */
  intent: IntentResult;
  /** Available conversation and system messages. */
  messages: InputMessage[];
  /** Verified image metadata available as image-task context. */
  availableImages?: Array<Record<string, unknown>>;
  /** Source limits and language-partition policy supplied to the system prompt. */
  sources: SourcesConfig;
  /** ISO-639-1 UI locale used when the classifier left the language unset. */
  language?: string;
};
