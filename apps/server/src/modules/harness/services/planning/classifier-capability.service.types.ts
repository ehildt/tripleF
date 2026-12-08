import type { DomainCapability } from '../../helpers/planning/domain-capability.model.js';

/** One immutable-per-request view of the legacy tool vocabulary and domain proposals. */
export interface ClassifierCapabilitySnapshot {
  /** Effective classifier/legacy-execution tool names after provider and Finance policy. */
  enabledToolNames: string[];
  /** Enabled public domains advertised to the classifier and used by plan compilation. */
  domainCapabilities: readonly DomainCapability[];
}
