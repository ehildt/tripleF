import type { IntentResult } from '@triplef/agent/schemas';
import type { InputMessage } from '@triplef/ai-sdk';

import type { HarnessDomainResult } from '../../../services/execution/domain-result.model.js';

/** Intent fields that influence final-response presentation and tool context. */
export type FinalMessageIntent = Partial<
  Pick<
    IntentResult,
    'template' | 'imageCount' | 'videoCount' | 'contentCreator'
  >
>;

/** Exact harness context slice consumed by final-message construction. */
export interface FinalMessagesContext {
  /** Conversation history supplied to the model. */
  request: { messages: InputMessage[] };
  /** Optional interpretation and clarification data used for prompt assembly. */
  outputs?: {
    /** Presentation-related intent fields supplied by interpretation. */
    intent?: FinalMessageIntent;
    /** Model-drafted target clarification supplied as untrusted data. */
    obsidianClarification?: string;
    /** Successful required domain outputs available for final composition. */
    domainResults?: HarnessDomainResult[];
  };
}
