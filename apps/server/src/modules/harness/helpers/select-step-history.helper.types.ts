import type { InputMessage } from '@triplef/ai-sdk';

/** Raw messages retained for a downstream step plus selection accounting. */
export type StepHistorySelection = {
  /** Messages selected from the non-system conversation history. */
  messages: InputMessage[];
  /** Whether the full transcript or derived query-focused history was selected. */
  mode: 'full' | 'derived';
};

/** Inputs controlling downstream conversation-history selection. */
export type SelectStepHistoryParams = {
  /** Non-system messages available for selection. */
  messages: InputMessage[];
  /** Response template whose semantics may require full history. */
  template?: string;
  /** Explicit vault authoring needs the full design transcript, not just the latest turn. */
  preserveFullHistory?: boolean;
};
