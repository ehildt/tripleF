import type { DomainCapability } from '../../helpers/planning/domain-capability.model.js';

/** One immutable-per-request view of public domain proposals. */
export interface ClassifierCapabilitySnapshot {
  /** Enabled public domains advertised to the classifier and used by plan compilation. */
  domainCapabilities: readonly DomainCapability[];
}
