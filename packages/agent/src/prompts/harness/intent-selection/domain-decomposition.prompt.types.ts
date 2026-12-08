import type { DomainName } from '../../../schemas/domain-contracts/domain-execution.schema.js';

/** Classifier-safe description of one enabled domain pipeline. */
export interface IntentDomainCapability {
  /** Stable public domain identifier; implementation class names are never exposed. */
  domain: DomainName;
  /** Concise user-capability description that helps the classifier decompose the request. */
  description: string;
}
