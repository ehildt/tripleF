import type { DomainCapability } from '../../helpers/planning/domain-capability.model.js';
import type { AssistantId } from '../../services/engine/harness-step.types.js';

import type {
  DomainAvailability,
  DomainAvailabilityRequest,
} from './domain-availability.model.js';
import type { ExecutableToolName } from './domain-definition.model.js';
import type {
  DomainRegistration,
  DomainWorker,
} from './domain-worker.model.js';

/** Immutable-per-request domain catalog and effective enabled tool union. */
export interface DomainRegistrySnapshot {
  /** Enabled classifier-selectable capability views used for prompting and compilation. */
  readonly capabilities: readonly DomainCapability[];
  /** Enabled domain-owned and inherited tools before legacy vocabulary filtering. */
  readonly enabledToolNames: readonly ExecutableToolName[];
  /** All registration snapshots, including parent-only and non-executable definitions. */
  readonly registrations: readonly DomainRegistrationSnapshot[];
}

/** Effective availability for one registered domain definition. */
interface DomainRegistrationSnapshot {
  /** Registered definition and its optional real executor. */
  readonly registration: DomainRegistration;
  /** Effective availability for the current request. */
  readonly availability: DomainAvailability;
}

/** Inputs for resolving a real worker immediately before execution. */
export interface ResolveDomainWorkerParams {
  /** Stable domain identifier requested by the compiled plan or parent. */
  readonly domain: AssistantId;
  /** Activation channel being attempted. */
  readonly activation: 'parent' | 'classifier' | 'subscription';
  /** Effective request filters used by availability policy. */
  readonly request?: DomainAvailabilityRequest;
}

/** Worker resolved only after domain, activation, and availability validation. */
export type ResolvedDomainWorker = DomainWorker;
