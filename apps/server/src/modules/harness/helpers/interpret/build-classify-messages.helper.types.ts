import type { IntentDomainCapability } from '@triplef/agent/prompts';
import type { InputMessage } from '@triplef/ai-sdk';

/** Inputs for one deterministic classifier-message construction. */
export interface BuildClassifyMessagesParams {
  /** Full conversation used for transcript extraction and the latest user turn. */
  messages: InputMessage[];
  /** Effective legacy tool vocabulary available to the classifier. */
  enabledToolNames: string[];
  /** ISO-639-1 UI locale, when supplied by the client. */
  language?: string;
  /** Optional second-pass memory evidence section. */
  memoryProbe?: string;
  /** Optional AI persona name used to disambiguate direct address. */
  personaName?: string;
  /** Public domain capabilities shared with validation and compilation. */
  domainCapabilities: readonly IntentDomainCapability[];
  /** Caller-supplied current timestamp; the pure helper never reads the clock. */
  currentTimestamp: string;
}
