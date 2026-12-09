import type { IntentResult } from '@triplef/agent/schemas';
import type { InputMessage } from '@triplef/ai-sdk';

import type { ThinkMode } from '../../ollama/types/think-mode.type.js';
import type { HarnessJobPayload } from '../dtos/harness-job.dto.js';
import type { CompiledDomainPlan } from '../helpers/planning/compile-domain-plan.helper.types.js';

/** Completed classifier output and its accumulated provider-neutral usage. */
export type InterpretResult = {
  /** Validated intent retained for the parent pipeline. */
  intent: IntentResult;
  /** Total classifier input tokens across all attempts, when reported. */
  inputTokens?: number;
  /** Total classifier output tokens across all attempts, when reported. */
  outputTokens?: number;
};

/** Inputs and callbacks for one interpretation pass. */
export type InterpretParams = {
  /** Request filters used to resolve effective domain enablement. */
  filters?: HarnessJobPayload['filters'];
  /** Whether the selected model can execute the request's attached visual work. */
  visionAvailable?: boolean;
  /** Whether attached image/PDF work requires Vision routing. */
  hasAttachments?: boolean;
  /** Root request identity used in diagnostics and deterministic plan IDs. */
  requestId: string;
  /** Model selected for classification. */
  model: string;
  /** Full conversation messages from which the classifier derives context. */
  messages: InputMessage[];
  /** Ollama model retention policy forwarded to the provider. */
  keepAlive?: string;
  /** Normalized thinking mode forwarded to the provider. */
  think?: ThinkMode;
  /** Requested model context-window size. */
  numCtx?: number;
  /** Cooperative cancellation signal for active model work. */
  abortSignal?: AbortSignal;
  /** Receives each schema- and graph-validated intent. */
  onIntent?: (intent: IntentResult) => void;
  /** Receives each valid compiled plan; clarification produces an empty plan. */
  onDomainPlan?: (plan: CompiledDomainPlan) => void;
  /**
   * Streamed reasoning (thinking) deltas from the classifier — forwarded to
   * the client so the "understanding" phase shows thinking just like the
   * respond step does. Absent when the model is not thinking.
   */
  onReasoningDelta?: (delta: string) => void;
  /** ISO-639-1 code of the active UI locale (browser-detected or user-selected). */
  language?: string;
  /**
   * Rendered memory-probe block injected into the classify system message for
   * a second-chance interpretation pass (see InterpretStepService). Absent on
   * the first pass.
   */
  memoryProbe?: string;
  /**
   * The AI's own name (from the cognition persona), injected so the
   * classifier recognizes a bare address ("Shinku?") as a direct call to the
   * AI rather than a familiarity question about a public figure.
   */
  personaName?: string;
};
