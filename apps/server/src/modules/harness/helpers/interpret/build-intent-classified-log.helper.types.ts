import type { IntentResult } from '@triplef/agent/schemas';
import type { CoreLogData } from '@triplef/core-logger';

import type {
  CompiledDomainPlan,
  CompiledDomainUnit,
} from '../planning/compile-domain-plan.helper.types.js';

/** Inputs for the successful classifier-attempt diagnostic payload. */
export interface BuildIntentClassifiedLogParams {
  /** Root request identity used for log correlation. */
  requestId: string;
  /** Model that produced the accepted interpretation. */
  model: string;
  /** One-based retry attempt that produced the accepted interpretation. */
  attempt: number;
  /** Schema-validated classifier result. */
  intent: IntentResult;
  /** Server-compiled inert domain plan associated with the intent. */
  domainPlan: CompiledDomainPlan;
  /** Input tokens reported for this attempt. */
  inputTokens: number;
  /** Output tokens reported for this attempt. */
  outputTokens: number;
}

/** Compact selected-unit diagnostic without task text or dependency internals. */
interface SelectedDomainUnitLog {
  /** Stable request-local unit ID. */
  id: CompiledDomainUnit['id'];
  /** Public domain selected for the unit. */
  domain: CompiledDomainUnit['domain'];
  /** Whether the unit is required for final composition. */
  required: CompiledDomainUnit['required'];
  /** Server-owned activation channel. */
  activation: CompiledDomainUnit['activation'];
}

/** Complete structured payload emitted after a successful interpretation attempt. */
export interface IntentClassifiedLog extends CoreLogData {
  /** Stable log message. */
  msg: 'Intent classified';
  /** Root request identity. */
  requestId: string;
  /** Harness lifecycle step. */
  step: 'interpret';
  /** Classifier model identifier. */
  model: string;
  /** Successful one-based retry attempt. */
  attempt: number;
  /** Normalized response language, when classified. */
  language: IntentResult['language'];
  /** Selected response template. */
  template: IntentResult['template'];
  /** Selected prompt variant. */
  prompt: IntentResult['prompt'];
  /** Legacy tool selection retained by the current execution bridge. */
  tools: IntentResult['tools'];
  /** Existing image-preprocessing plan. */
  plan: IntentResult['plan'];
  /** Classifier-proposed domain execution units. */
  executionPlan: IntentResult['executionPlan'];
  /** Compact server-selected units in compiled order. */
  selectedPlan: SelectedDomainUnitLog[];
  /** Number of exact-version subscriptions compiled for the request. */
  domainSubscriptions: number;
  /** Classifier rationale. */
  reasoning: IntentResult['reasoning'];
  /** Classifier-produced conversation summary. */
  contextSummary: IntentResult['contextSummary'];
  /** Whether the model requested clarification. */
  clarification: IntentResult['needsClarification'];
  /** Input tokens used by this attempt. */
  inputTokens: number;
  /** Output tokens produced by this attempt. */
  outputTokens: number;
}
