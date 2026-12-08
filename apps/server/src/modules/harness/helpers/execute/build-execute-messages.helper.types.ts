import type { IntentResult } from '@triplef/agent/schemas';
import type { InputMessage } from '@triplef/ai-sdk';

import type { HistorySelection } from '../respond/build-execution-messages.helper.types.js';

/** Conversation request slice consumed by execute-message construction. */
interface ExecuteMessagesRequest {
  /** Model-facing conversation and system messages. */
  messages: InputMessage[];
}

/** Interpretation output slice consumed by execute-message construction. */
interface ExecuteMessagesOutputs {
  /** Validated intent used for prompt and history selection. */
  intent?: IntentResult;
}

/** Exact harness context slice consumed by execute-message construction. */
export interface ExecuteMessagesContext {
  /** Conversation request supplied to the model. */
  request: ExecuteMessagesRequest;
  /** Interpretation outputs available to the execute phase. */
  outputs: ExecuteMessagesOutputs;
}

/** Messages and history accounting produced for the execute model call. */
export interface ExecuteMessagesResult {
  /** System prompt followed by the selected conversation messages. */
  messages: InputMessage[];
  /** Counts describing how much raw history survived selection. */
  historySelection: HistorySelection;
}
